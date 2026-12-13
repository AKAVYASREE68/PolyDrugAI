"""Server-side access tiering and quota enforcement (Guest Explorer, Free Researcher, Research Pro)."""

from __future__ import annotations
from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import hmac
import threading
import time
from typing import Any
import uuid

from backend.config.settings import (
    DEFAULT_MODEL_NAME,
    FREE_DAILY_PDF_UPLOADS,
    FREE_DAILY_PREDICTIONS,
    FREE_MAX_SAVED_PREDICTIONS,
    GUEST_DAILY_PREDICTIONS,
    GUEST_SESSION_SECRET,
    PRO_DAILY_PDF_UPLOADS,
    PRO_DAILY_PREDICTIONS,
    PRO_MAX_SAVED_PREDICTIONS,
)
from backend.services.firebase_auth_service import AuthenticatedUser


class QuotaExceededError(PermissionError):
    """Raised when caller exceeds daily quota or tier entitlement (HTTP 429 or 403)."""

    def __init__(self, message: str, status_code: int = 429, error_code: str = "quota_exceeded") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


@dataclass(frozen=True)
class AccessPolicy:
    tier: str
    entitlement_source: str
    daily_predictions: int
    daily_pdf_uploads: int
    max_saved_predictions: int
    allowed_models: list[str]
    presets_only: bool
    can_compare: bool
    can_save_cloud: bool
    can_export_pdf: bool


ALL_MODEL_NAMES = [
    "LightGBM",
    "RandomForest",
    "CatBoost",
    "XGBoost",
    "DecisionTree",
    "NeuralNetwork",
    "LogisticRegression_TTR",
]


class QuotaService:
    """Enforces daily prediction and PDF export quotas per tier on the server."""

    def __init__(
        self,
        guest_secret: str = GUEST_SESSION_SECRET,
        guest_daily_predictions: int = GUEST_DAILY_PREDICTIONS,
        free_daily_predictions: int = FREE_DAILY_PREDICTIONS,
        free_max_saved_predictions: int = FREE_MAX_SAVED_PREDICTIONS,
        free_daily_pdf_uploads: int = FREE_DAILY_PDF_UPLOADS,
        pro_daily_predictions: int = PRO_DAILY_PREDICTIONS,
        pro_max_saved_predictions: int = PRO_MAX_SAVED_PREDICTIONS,
        pro_daily_pdf_uploads: int = PRO_DAILY_PDF_UPLOADS,
    ) -> None:
        self._secret = guest_secret.encode("utf-8")
        self.guest_daily_predictions = guest_daily_predictions
        self.free_daily_predictions = free_daily_predictions
        self.free_max_saved_predictions = free_max_saved_predictions
        self.free_daily_pdf_uploads = free_daily_pdf_uploads
        self.pro_daily_predictions = pro_daily_predictions
        self.pro_max_saved_predictions = pro_max_saved_predictions
        self.pro_daily_pdf_uploads = pro_daily_pdf_uploads
        self._lock = threading.Lock()
        self._usage: dict[tuple[str, str, str], int] = {}

    @staticmethod
    def _utc_day() -> str:
        return datetime.now(timezone.utc).strftime("%Y-%m-%d")

    def issue_guest_token(self, guest_id: str | None = None) -> str:
        gid = guest_id or uuid.uuid4().hex[:20]
        exp_ts = int(time.time()) + 86400
        payload = f"{gid}.{exp_ts}"
        sig = hmac.new(self._secret, payload.encode("utf-8"), hashlib.sha256).hexdigest()[:32]
        return f"{payload}.{sig}"

    def verify_guest_token(self, token: str | None) -> str | None:
        if not token or not isinstance(token, str):
            return None
        parts = token.strip().split(".")
        if len(parts) != 3:
            return None
        gid, exp_str, sig = parts
        if not gid or not exp_str.isdigit():
            return None
        if int(exp_str) < int(time.time()):
            return None
        payload = f"{gid}.{exp_str}"
        expected = hmac.new(self._secret, payload.encode("utf-8"), hashlib.sha256).hexdigest()[:32]
        if not hmac.compare_digest(sig, expected):
            return None
        return gid

    def resolve_or_create_guest_id(self, supplied_token: str | None) -> tuple[str, str]:
        gid = self.verify_guest_token(supplied_token)
        if gid:
            return gid, supplied_token  # type: ignore[return-value]
        new_gid = uuid.uuid4().hex[:20]
        return new_gid, self.issue_guest_token(new_gid)

    def get_policy(self, auth_user: AuthenticatedUser | None) -> AccessPolicy:
        if auth_user is None:
            return AccessPolicy(
                tier="guest",
                entitlement_source="anonymous_guest",
                daily_predictions=self.guest_daily_predictions,
                daily_pdf_uploads=0,
                max_saved_predictions=0,
                allowed_models=[DEFAULT_MODEL_NAME],
                presets_only=True,
                can_compare=False,
                can_save_cloud=False,
                can_export_pdf=False,
            )

        if auth_user.is_admin or auth_user.tier == "pro":
            tier_name = "admin" if auth_user.is_admin else "pro"
            return AccessPolicy(
                tier=tier_name,
                entitlement_source=auth_user.role_source,
                daily_predictions=self.pro_daily_predictions,
                daily_pdf_uploads=self.pro_daily_pdf_uploads,
                max_saved_predictions=self.pro_max_saved_predictions,
                allowed_models=list(ALL_MODEL_NAMES),
                presets_only=False,
                can_compare=True,
                can_save_cloud=True,
                can_export_pdf=True,
            )

        return AccessPolicy(
            tier="free",
            entitlement_source="authenticated_researcher",
            daily_predictions=self.free_daily_predictions,
            daily_pdf_uploads=self.free_daily_pdf_uploads,
            max_saved_predictions=self.free_max_saved_predictions,
            allowed_models=list(ALL_MODEL_NAMES),
            presets_only=False,
            can_compare=True,
            can_save_cloud=True,
            can_export_pdf=True,
        )

    def _keys_for_subject(
        self,
        action: str,
        auth_user: AuthenticatedUser | None,
        guest_id: str | None,
        client_ip: str,
    ) -> list[tuple[str, str, str]]:
        day = self._utc_day()
        if auth_user is not None:
            return [(day, action, f"uid:{auth_user.uid}")]
        keys = [(day, action, f"ip:{client_ip}")]
        if guest_id:
            keys.append((day, action, f"gid:{guest_id}"))
        return keys

    def get_usage(
        self,
        action: str,
        auth_user: AuthenticatedUser | None,
        guest_id: str | None,
        client_ip: str,
    ) -> int:
        keys = self._keys_for_subject(action, auth_user, guest_id, client_ip)
        with self._lock:
            return max((self._usage.get(k, 0) for k in keys), default=0)

    def check_and_consume(
        self,
        action: str,
        limit: int,
        auth_user: AuthenticatedUser | None,
        guest_id: str | None,
        client_ip: str,
        units: int = 1,
    ) -> tuple[int, int]:
        """Atomically check remaining quota and record usage. Returns (used, remaining)."""
        if limit <= 0:
            raise QuotaExceededError(
                "This capability is disabled for your current access tier. Sign in for Free Researcher access.",
                status_code=403,
                error_code="tier_restricted",
            )
        keys = self._keys_for_subject(action, auth_user, guest_id, client_ip)
        day = self._utc_day()
        with self._lock:
            # Prune prior UTC days to keep memory bounded
            stale = [k for k in self._usage if k[0] != day]
            for k in stale:
                self._usage.pop(k, None)

            current_used = max((self._usage.get(k, 0) for k in keys), default=0)
            if current_used + units > limit:
                tier_label = "Guest Explorer" if auth_user is None else auth_user.tier.title()
                raise QuotaExceededError(
                    f"Daily {action} limit reached ({limit}/day for {tier_label}).",
                    status_code=429,
                    error_code="quota_exceeded",
                )
            for k in keys:
                self._usage[k] = max(self._usage.get(k, 0), current_used) + units
            new_used = current_used + units
            return new_used, max(0, limit - new_used)

    def describe_access(
        self,
        auth_user: AuthenticatedUser | None,
        supplied_guest_token: str | None,
        client_ip: str,
    ) -> dict[str, Any]:
        policy = self.get_policy(auth_user)
        guest_token = None
        guest_id = None
        if auth_user is None:
            guest_id, guest_token = self.resolve_or_create_guest_id(supplied_guest_token)

        pred_used = self.get_usage("prediction", auth_user, guest_id, client_ip)
        pdf_used = self.get_usage("pdf_upload", auth_user, guest_id, client_ip)
        payload: dict[str, Any] = {
            "tier": policy.tier,
            "entitlement_source": policy.entitlement_source,
            "daily_prediction_limit": policy.daily_predictions,
            "daily_predictions_used": pred_used,
            "daily_predictions_remaining": max(0, policy.daily_predictions - pred_used),
            "daily_pdf_upload_limit": policy.daily_pdf_uploads,
            "daily_pdf_uploads_used": pdf_used,
            "daily_pdf_uploads_remaining": max(0, policy.daily_pdf_uploads - pdf_used),
            "max_saved_predictions": policy.max_saved_predictions,
            "allowed_models": policy.allowed_models,
            "presets_only": policy.presets_only,
            "can_compare": policy.can_compare,
            "can_save_cloud": policy.can_save_cloud,
            "can_export_pdf": policy.can_export_pdf,
            "proposed_pro_limits": {
                "daily_prediction_limit": self.pro_daily_predictions,
                "daily_pdf_upload_limit": self.pro_daily_pdf_uploads,
                "max_saved_predictions": self.pro_max_saved_predictions,
                "billing_enabled": False,
            },
        }
        if guest_token:
            payload["guest_token"] = guest_token
        return payload
