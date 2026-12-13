"""Firebase ID token verification and standardized RBAC resolution."""

from __future__ import annotations
from dataclasses import dataclass
import logging
import threading
import time
from typing import Callable
from urllib.parse import quote

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
import requests

from backend.config.settings import FIREBASE_AUTH_TIMEOUT_SECONDS

logger = logging.getLogger(__name__)


class FirebaseAuthError(PermissionError):
    """Raised when a request lacks a valid Firebase ID token (HTTP 401)."""


class ForbiddenError(PermissionError):
    """Raised when an authenticated user attempts unauthorized access (HTTP 403)."""


@dataclass(frozen=True)
class AuthenticatedUser:
    """Identity extracted from a verified Firebase ID token and standardized RBAC."""

    uid: str
    email: str | None
    role: str
    is_admin: bool
    role_source: str = "token"
    tier: str = "free"


class FirebaseTokenVerifier:
    """Verifies Firebase Auth JWTs and standardizes admin resolution (claims + Firestore role)."""

    def __init__(
        self,
        project_id: str,
        verify_fn: Callable | None = None,
        role_lookup_fn: Callable[[str, str], str | None] | None = None,
        enable_firestore_role_lookup: bool | None = None,
        auth_timeout_seconds: float = FIREBASE_AUTH_TIMEOUT_SECONDS,
        role_cache_ttl_seconds: int = 60,
    ) -> None:
        cleaned_project = (project_id or "").strip()
        if not cleaned_project:
            raise ValueError("FIREBASE_PROJECT_ID must be configured and non-empty.")

        self.project_id = cleaned_project
        self._http_session = requests.Session()
        self._request_adapter = google_requests.Request(session=self._http_session)
        self._verify_fn = verify_fn or id_token.verify_firebase_token
        self._role_lookup_fn = role_lookup_fn
        # Default: query Firestore REST for live tokens unless a unit-test verify_fn was injected without role_lookup_fn.
        self._enable_firestore_lookup = (
            enable_firestore_role_lookup
            if enable_firestore_role_lookup is not None
            else (verify_fn is None or role_lookup_fn is not None)
        )
        self._auth_timeout = auth_timeout_seconds
        self._role_cache_ttl = role_cache_ttl_seconds
        self._role_cache: dict[str, tuple[str, float]] = {}
        self._cache_lock = threading.Lock()

    def verify_header(self, authorization_header: str | None) -> AuthenticatedUser:
        """Extract and cryptographically verify Bearer <id_token>."""
        if not authorization_header or not authorization_header.startswith("Bearer "):
            raise FirebaseAuthError("Missing or malformed Authorization: Bearer <token> header.")

        token = authorization_header[len("Bearer "):].strip()
        if not token:
            raise FirebaseAuthError("Empty Firebase ID token.")

        try:
            decoded = self._verify_fn(token, self._request_adapter, audience=self.project_id)
        except Exception as exc:
            logger.warning("Firebase ID token verification failed: %s", type(exc).__name__)
            raise FirebaseAuthError("Invalid or expired Firebase ID token.") from exc

        uid = str(decoded.get("uid") or decoded.get("user_id") or decoded.get("sub") or "").strip()
        if not uid or "/" in uid or "\\" in uid or ".." in uid:
            raise FirebaseAuthError("Verified token does not contain a valid Firebase UID.")

        claim_role = str(decoded.get("role") or "").strip().lower()
        claim_tier = str(decoded.get("tier") or "").strip().lower()
        claim_admin = bool(decoded.get("admin") is True or claim_role == "admin")
        if claim_admin:
            return AuthenticatedUser(
                uid=uid,
                email=decoded.get("email"),
                role="admin",
                is_admin=True,
                role_source="custom_claim",
                tier="pro",
            )

        resolved_role = "researcher"
        resolved_tier = "pro" if claim_tier == "pro" else "free"
        role_source = "custom_claim" if claim_tier == "pro" else "default"
        if self._enable_firestore_lookup:
            fs_role, fs_tier = self._resolve_firestore_profile(uid, token)
            if fs_role == "admin":
                resolved_role = "admin"
                resolved_tier = "pro"
                role_source = "firestore"
            elif fs_role == "researcher":
                role_source = "firestore"
                if fs_tier == "pro":
                    resolved_tier = "pro"

        return AuthenticatedUser(
            uid=uid,
            email=decoded.get("email"),
            role=resolved_role,
            is_admin=resolved_role == "admin",
            role_source=role_source,
            tier=resolved_tier,
        )

    def _resolve_firestore_role(self, uid: str, verified_token: str) -> str | None:
        role, _ = self._resolve_firestore_profile(uid, verified_token)
        return role

    def _resolve_firestore_profile(self, uid: str, verified_token: str) -> tuple[str | None, str]:
        now = time.monotonic()
        with self._cache_lock:
            cached = self._role_cache.get(uid)
            if cached and cached[2] > now:
                return cached[0], cached[1]

        try:
            if self._role_lookup_fn is not None:
                raw = self._role_lookup_fn(uid, verified_token)
                if isinstance(raw, tuple):
                    raw_role, raw_tier = raw[0], raw[1]
                else:
                    raw_role, raw_tier = raw, "free"
            else:
                raw_role, raw_tier = self._fetch_firestore_user_profile(uid, verified_token)
        except Exception as exc:
            logger.warning("Firestore role lookup failed closed for %s: %s", uid, type(exc).__name__)
            return None, "free"

        normalized_role = str(raw_role or "").strip().lower()
        role_value = normalized_role if normalized_role in ("admin", "researcher") else "researcher"
        normalized_tier = str(raw_tier or "").strip().lower()
        tier_value = "pro" if normalized_tier == "pro" else "free"
        with self._cache_lock:
            if len(self._role_cache) > 512:
                self._role_cache.clear()
            self._role_cache[uid] = (role_value, tier_value, now + float(self._role_cache_ttl))
        return role_value, tier_value

    def _fetch_firestore_user_profile(self, uid: str, verified_token: str) -> tuple[str | None, str]:
        """Read only users/{uid} via Firestore REST using the user's own verified ID token."""
        url = (
            f"https://firestore.googleapis.com/v1/projects/{quote(self.project_id, safe='')}"
            f"/databases/(default)/documents/users/{quote(uid, safe='')}"
        )
        resp = self._http_session.get(
            url,
            headers={"Authorization": f"Bearer {verified_token}"},
            timeout=self._auth_timeout,
        )
        if resp.status_code == 404 or not resp.ok:
            return None, "free"
        fields = (resp.json() or {}).get("fields") or {}
        role_val = (fields.get("role") or {}).get("stringValue")
        tier_val = (fields.get("tier") or {}).get("stringValue") or "free"
        return role_val, tier_val
