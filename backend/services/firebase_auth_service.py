"""Firebase ID token verification for protected Flask endpoints."""

from __future__ import annotations
from dataclasses import dataclass
import logging
from typing import Callable

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

logger = logging.getLogger(__name__)


class FirebaseAuthError(PermissionError):
    """Raised when a request lacks a valid Firebase ID token (HTTP 401)."""


class ForbiddenError(PermissionError):
    """Raised when an authenticated user attempts unauthorized cross-user access (HTTP 403)."""


@dataclass(frozen=True)
class AuthenticatedUser:
    """Identity extracted solely from a verified Firebase ID token."""

    uid: str
    email: str | None
    role: str
    is_admin: bool


class FirebaseTokenVerifier:
    """Verifies Firebase Auth JWTs against Google's public x509 certificates."""

    def __init__(
        self,
        project_id: str,
        verify_fn: Callable | None = None,
    ) -> None:
        self.project_id = project_id
        self._request_adapter = google_requests.Request()
        self._verify_fn = verify_fn or id_token.verify_firebase_token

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

        role = str(decoded.get("role") or "researcher")
        is_admin = bool(decoded.get("admin") is True or role == "admin")
        return AuthenticatedUser(
            uid=uid,
            email=decoded.get("email"),
            role=role,
            is_admin=is_admin,
        )
