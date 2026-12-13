"""Secure server-side Supabase Storage service for private PDF research reports."""

from __future__ import annotations
from dataclasses import dataclass
import inspect
import logging
import os
import re
from typing import Any, BinaryIO, Iterator
from urllib.parse import quote
import uuid

import requests

from backend.config.settings import (
    ALLOWED_REPORT_MIME_TYPE,
    MAX_REPORT_FILE_BYTES,
    PDF_STREAM_CHUNK_BYTES,
    SUPABASE_BUCKET,
    SUPABASE_SECRET_KEY,
    SUPABASE_TIMEOUT_SECONDS,
    SUPABASE_URL,
    load_backend_env,
)

logger = logging.getLogger(__name__)

VALID_REPORT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,64}$")
PDF_MAGIC_HEADER = b"%PDF-"


class StorageError(Exception):
    """Base exception for storage operations with HTTP status code."""

    def __init__(self, message: str, status_code: int = 500, error_code: str = "storage_error") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


class StorageConfigError(StorageError):
    def __init__(self, message: str = "Supabase Storage credentials are not configured on the backend.") -> None:
        super().__init__(message, status_code=503, error_code="storage_unconfigured")


class StorageValidationError(StorageError):
    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message, status_code=status_code, error_code="validation_error")


class StorageNotFoundError(StorageError):
    def __init__(self, message: str = "Report PDF not found.") -> None:
        super().__init__(message, status_code=404, error_code="not_found")


class StorageUpstreamError(StorageError):
    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message, status_code=status_code, error_code="upstream_storage_error")


@dataclass(frozen=True)
class ValidatedPdf:
    """Sanitized and validated PDF payload ready for storage."""

    report_id: str
    file_name: str
    content_type: str
    file_size: int
    data: bytes


class SupabaseStorageService:
    """Manages private PDF reports in Supabase Storage on behalf of verified Firebase users."""

    def __init__(
        self,
        supabase_url: str | None = None,
        secret_key: str | None = None,
        bucket: str | None = None,
        timeout_seconds: float | None = None,
        http_session: requests.Session | None = None,
    ) -> None:
        if supabase_url is None or secret_key is None or bucket is None:
            load_backend_env()
        self.supabase_url = (
            supabase_url if supabase_url is not None else (os.getenv("SUPABASE_URL", "").strip() or SUPABASE_URL)
        ).rstrip("/")
        self.secret_key = (
            secret_key.strip()
            if secret_key is not None
            else (os.getenv("SUPABASE_SECRET_KEY", "").strip() or SUPABASE_SECRET_KEY.strip())
        )
        self.bucket = (
            bucket.strip()
            if bucket is not None
            else (os.getenv("SUPABASE_BUCKET", "").strip() or SUPABASE_BUCKET.strip())
        )
        self.timeout = timeout_seconds if timeout_seconds is not None else SUPABASE_TIMEOUT_SECONDS
        self.session = http_session or requests.Session()

    @property
    def is_configured(self) -> bool:
        return bool(self.supabase_url and self.secret_key and self.bucket)

    def diagnostics(self) -> dict[str, bool]:
        """Return safe non-secret configuration boolean flags (never logs or returns key material)."""
        return {
            "SUPABASE_URL_configured": bool(self.supabase_url),
            "SUPABASE_SECRET_KEY_configured": bool(self.secret_key),
            "SUPABASE_BUCKET_configured": bool(self.bucket),
        }

    def _require_configured(self) -> None:
        if not self.is_configured:
            raise StorageConfigError(
                "Supabase Storage is not configured. Set SUPABASE_URL, SUPABASE_SECRET_KEY, and SUPABASE_BUCKET in backend environment."
            )

    def _auth_headers(self, extra: dict[str, str] | None = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.secret_key}",
            "apikey": self.secret_key,
        }
        if extra:
            headers.update(extra)
        return headers

    @staticmethod
    def validate_report_id(report_id: str | None) -> str:
        """Ensure report_id is safe against path traversal and injection."""
        if not report_id:
            return f"rep_{uuid.uuid4().hex[:16]}"
        candidate = str(report_id).strip()
        if not VALID_REPORT_ID_RE.fullmatch(candidate):
            raise StorageValidationError(
                "Invalid reportId. Must be 4-64 alphanumeric, hyphen, or underscore characters."
            )
        return candidate

    @staticmethod
    def _validate_upload_metadata(
        filename: str | None,
        content_type: str | None,
        report_id: str | None = None,
    ) -> tuple[str, str]:
        safe_report_id = SupabaseStorageService.validate_report_id(report_id)

        clean_name = os.path.basename((filename or "").strip())
        if not clean_name.lower().endswith(".pdf"):
            raise StorageValidationError("Invalid file extension. Only .pdf files are permitted.")

        normalized_mime = (content_type or "").split(";")[0].strip().lower()
        if normalized_mime != ALLOWED_REPORT_MIME_TYPE:
            raise StorageValidationError("Invalid MIME type. Only application/pdf is permitted.")

        return safe_report_id, clean_name

    @staticmethod
    def validate_pdf_upload(
        raw_bytes: bytes,
        filename: str | None,
        content_type: str | None,
        report_id: str | None = None,
    ) -> ValidatedPdf:
        """Enforce PDF extension, MIME type, %PDF- signature, and 15 MB limit."""
        safe_report_id, clean_name = SupabaseStorageService._validate_upload_metadata(
            filename=filename,
            content_type=content_type,
            report_id=report_id,
        )

        size = len(raw_bytes)
        if size == 0:
            raise StorageValidationError("Uploaded PDF file is empty.")
        if size > MAX_REPORT_FILE_BYTES:
            raise StorageValidationError(
                f"File size ({size} bytes) exceeds the 15 MB maximum limit.",
                status_code=413,
            )
        if not raw_bytes.startswith(PDF_MAGIC_HEADER):
            raise StorageValidationError("Uploaded file does not have a valid PDF header (%PDF-).")

        return ValidatedPdf(
            report_id=safe_report_id,
            file_name=clean_name,
            content_type=ALLOWED_REPORT_MIME_TYPE,
            file_size=size,
            data=raw_bytes,
        )

    @staticmethod
    def validate_pdf_stream(
        stream: BinaryIO,
        filename: str | None,
        content_type: str | None,
        report_id: str | None = None,
        max_bytes: int = MAX_REPORT_FILE_BYTES,
        chunk_size: int = PDF_STREAM_CHUNK_BYTES,
    ) -> ValidatedPdf:
        """Read uploaded stream in bounded chunks, aborting early on oversize or invalid PDF header."""
        safe_report_id, clean_name = SupabaseStorageService._validate_upload_metadata(
            filename=filename,
            content_type=content_type,
            report_id=report_id,
        )

        buf = bytearray()
        header_checked = False
        while True:
            chunk = stream.read(chunk_size)
            if not chunk:
                break
            if len(buf) + len(chunk) > max_bytes:
                raise StorageValidationError(
                    f"File size exceeds the {max_bytes // (1024 * 1024)} MB maximum limit.",
                    status_code=413,
                )
            buf.extend(chunk)
            if not header_checked and len(buf) >= len(PDF_MAGIC_HEADER):
                if not bytes(buf[: len(PDF_MAGIC_HEADER)]).startswith(PDF_MAGIC_HEADER):
                    raise StorageValidationError("Uploaded file does not have a valid PDF header (%PDF-).")
                header_checked = True

        if len(buf) == 0:
            raise StorageValidationError("Uploaded PDF file is empty.")
        if not bytes(buf).startswith(PDF_MAGIC_HEADER):
            raise StorageValidationError("Uploaded file does not have a valid PDF header (%PDF-).")

        raw_bytes = bytes(buf)
        return ValidatedPdf(
            report_id=safe_report_id,
            file_name=clean_name,
            content_type=ALLOWED_REPORT_MIME_TYPE,
            file_size=len(raw_bytes),
            data=raw_bytes,
        )

    @staticmethod
    def build_object_path(uid: str, report_id: str) -> str:
        """Build strict per-user storage object key: {uid}/{report_id}.pdf."""
        if not uid or "/" in uid or "\\" in uid or ".." in uid:
            raise StorageValidationError("Invalid authenticated UID.")
        safe_id = SupabaseStorageService.validate_report_id(report_id)
        return f"{uid}/{safe_id}.pdf"

    def _encode_object_path(self, object_path: str) -> str:
        return quote(object_path, safe="/")

    def inspect_bucket(self) -> dict[str, Any]:
        """Inspect Supabase private bucket configuration without exposing secrets."""
        self._require_configured()
        url = f"{self.supabase_url}/storage/v1/bucket/{quote(self.bucket, safe='')}"
        try:
            resp = self.session.get(url, headers=self._auth_headers(), timeout=self.timeout)
        except requests.Timeout as exc:
            raise StorageUpstreamError("Timed out connecting to Supabase Storage.", status_code=504) from exc
        except requests.RequestException as exc:
            logger.error("Supabase bucket inspection error: %s", type(exc).__name__)
            raise StorageUpstreamError("Failed to contact Supabase Storage.", status_code=502) from exc

        if resp.status_code == 404:
            raise StorageNotFoundError(f"Supabase bucket '{self.bucket}' was not found.")
        if not resp.ok:
            raise StorageUpstreamError(
                f"Supabase bucket inspection failed (HTTP {resp.status_code}).",
                status_code=502,
            )

        data = resp.json()
        return {
            "bucket": data.get("name", self.bucket),
            "public": bool(data.get("public", False)),
            "file_size_limit": data.get("file_size_limit"),
            "allowed_mime_types": data.get("allowed_mime_types"),
        }

    def upload_pdf(self, uid: str, validated: ValidatedPdf) -> dict[str, Any]:
        """Upload a validated PDF to {uid}/{report_id}.pdf in the private Supabase bucket."""
        self._require_configured()
        object_path = self.build_object_path(uid, validated.report_id)
        encoded = self._encode_object_path(object_path)
        url = f"{self.supabase_url}/storage/v1/object/{quote(self.bucket, safe='')}/{encoded}"

        try:
            resp = self.session.post(
                url,
                headers=self._auth_headers(
                    {
                        "Content-Type": ALLOWED_REPORT_MIME_TYPE,
                        "x-upsert": "true",
                    }
                ),
                data=validated.data,
                timeout=self.timeout,
            )
        except requests.Timeout as exc:
            raise StorageUpstreamError("Supabase upload timed out.", status_code=504) from exc
        except requests.RequestException as exc:
            logger.error("Supabase upload error for %s: %s", object_path, type(exc).__name__)
            raise StorageUpstreamError("Supabase Storage service unavailable during upload.", status_code=502) from exc

        if not resp.ok:
            logger.warning("Supabase upload rejected (HTTP %s) for %s", resp.status_code, object_path)
            raise StorageUpstreamError(
                f"Supabase Storage upload failed (HTTP {resp.status_code}).",
                status_code=502 if resp.status_code >= 500 else 400,
            )

        return {
            "reportId": validated.report_id,
            "ownerUid": uid,
            "fileName": validated.file_name,
            "storagePath": object_path,
            "contentType": validated.content_type,
            "fileSize": validated.file_size,
            "bucket": self.bucket,
        }

    def list_user_reports(self, uid: str) -> list[dict[str, Any]]:
        """List stored PDF objects strictly under {uid}/ prefix."""
        self._require_configured()
        if not uid or "/" in uid or "\\" in uid or ".." in uid:
            raise StorageValidationError("Invalid UID.")

        url = f"{self.supabase_url}/storage/v1/object/list/{quote(self.bucket, safe='')}"
        payload = {
            "prefix": f"{uid}/",
            "limit": 100,
            "offset": 0,
            "sortBy": {"column": "created_at", "order": "desc"},
        }
        try:
            resp = self.session.post(
                url,
                headers=self._auth_headers({"Content-Type": "application/json"}),
                json=payload,
                timeout=self.timeout,
            )
        except requests.Timeout as exc:
            raise StorageUpstreamError("Supabase list request timed out.", status_code=504) from exc
        except requests.RequestException as exc:
            logger.error("Supabase list error: %s", type(exc).__name__)
            raise StorageUpstreamError("Supabase Storage unavailable while listing reports.", status_code=502) from exc

        if not resp.ok:
            raise StorageUpstreamError(f"Supabase list failed (HTTP {resp.status_code}).", status_code=502)

        items = resp.json() if isinstance(resp.json(), list) else []
        results: list[dict[str, Any]] = []
        for entry in items:
            name = str(entry.get("name", ""))
            if not name.lower().endswith(".pdf"):
                continue
            report_id = name[:-4]
            meta = entry.get("metadata") or {}
            results.append(
                {
                    "reportId": report_id,
                    "ownerUid": uid,
                    "fileName": name,
                    "storagePath": f"{uid}/{name}",
                    "contentType": meta.get("mimetype", ALLOWED_REPORT_MIME_TYPE),
                    "fileSize": meta.get("size"),
                    "createdAt": entry.get("created_at"),
                }
            )
        return results

    def _supports_stream_kwarg(self) -> bool:
        try:
            sig = inspect.signature(self.session.get)
            return "stream" in sig.parameters or any(
                p.kind == inspect.Parameter.VAR_KEYWORD for p in sig.parameters.values()
            )
        except (TypeError, ValueError):
            return False

    def download_pdf_stream(self, uid: str, report_id: str) -> tuple[Iterator[bytes], int | None]:
        """Stream private PDF chunks for {uid}/{report_id}.pdf without buffering unbounded payloads."""
        self._require_configured()
        object_path = self.build_object_path(uid, report_id)
        encoded = self._encode_object_path(object_path)
        url = f"{self.supabase_url}/storage/v1/object/authenticated/{quote(self.bucket, safe='')}/{encoded}"

        get_kwargs: dict[str, Any] = {"headers": self._auth_headers(), "timeout": self.timeout}
        if self._supports_stream_kwarg():
            get_kwargs["stream"] = True

        try:
            resp = self.session.get(url, **get_kwargs)
        except requests.Timeout as exc:
            raise StorageUpstreamError("Supabase download timed out.", status_code=504) from exc
        except requests.RequestException as exc:
            logger.error("Supabase download error: %s", type(exc).__name__)
            raise StorageUpstreamError("Supabase Storage unavailable during download.", status_code=502) from exc

        if resp.status_code == 404:
            if hasattr(resp, "close"):
                resp.close()
            raise StorageNotFoundError(f"Report '{report_id}' not found.")
        if not resp.ok:
            if hasattr(resp, "close"):
                resp.close()
            raise StorageUpstreamError(f"Supabase download failed (HTTP {resp.status_code}).", status_code=502)

        resp_headers = getattr(resp, "headers", None) or {}
        declared_length: int | None = None
        raw_cl = resp_headers.get("Content-Length") or resp_headers.get("content-length")
        if raw_cl is not None:
            try:
                declared_length = int(raw_cl)
            except (TypeError, ValueError):
                declared_length = None
        if declared_length is not None and declared_length > MAX_REPORT_FILE_BYTES:
            if hasattr(resp, "close"):
                resp.close()
            raise StorageValidationError(
                f"Stored report exceeds the {MAX_REPORT_FILE_BYTES // (1024 * 1024)} MB download limit.",
                status_code=413,
            )

        def _chunk_generator() -> Iterator[bytes]:
            total = 0
            try:
                if hasattr(resp, "iter_content"):
                    for chunk in resp.iter_content(chunk_size=PDF_STREAM_CHUNK_BYTES):
                        if not chunk:
                            continue
                        total += len(chunk)
                        if total > MAX_REPORT_FILE_BYTES:
                            raise StorageValidationError("Downloaded stream exceeded 15 MB limit.", status_code=413)
                        yield chunk
                else:
                    content = getattr(resp, "content", b"") or b""
                    if len(content) > MAX_REPORT_FILE_BYTES:
                        raise StorageValidationError("Downloaded stream exceeded 15 MB limit.", status_code=413)
                    for i in range(0, len(content), PDF_STREAM_CHUNK_BYTES):
                        yield content[i : i + PDF_STREAM_CHUNK_BYTES]
            finally:
                if hasattr(resp, "close"):
                    resp.close()

        return _chunk_generator(), declared_length

    def download_pdf(self, uid: str, report_id: str) -> bytes:
        """Download bounded PDF bytes for {uid}/{report_id}.pdf."""
        chunks, _ = self.download_pdf_stream(uid, report_id)
        return b"".join(chunks)

    def create_signed_url(self, uid: str, report_id: str, expires_in: int = 120) -> dict[str, Any]:
        """Generate a short-lived signed download URL for {uid}/{report_id}.pdf."""
        self._require_configured()
        ttl = max(30, min(int(expires_in), 300))
        object_path = self.build_object_path(uid, report_id)
        encoded = self._encode_object_path(object_path)
        url = f"{self.supabase_url}/storage/v1/object/sign/{quote(self.bucket, safe='')}/{encoded}"

        try:
            resp = self.session.post(
                url,
                headers=self._auth_headers({"Content-Type": "application/json"}),
                json={"expiresIn": ttl},
                timeout=self.timeout,
            )
        except requests.Timeout as exc:
            raise StorageUpstreamError("Supabase signed URL request timed out.", status_code=504) from exc
        except requests.RequestException as exc:
            logger.error("Supabase signed URL error: %s", type(exc).__name__)
            raise StorageUpstreamError("Supabase Storage unavailable while signing URL.", status_code=502) from exc

        if resp.status_code == 404:
            raise StorageNotFoundError(f"Report '{report_id}' not found.")
        if not resp.ok:
            raise StorageUpstreamError(f"Supabase signed URL failed (HTTP {resp.status_code}).", status_code=502)

        body = resp.json()
        signed_rel = body.get("signedURL") or body.get("signedUrl") or ""
        full_signed_url = (
            f"{self.supabase_url}/storage/v1{signed_rel}"
            if signed_rel.startswith("/")
            else signed_rel
        )
        return {
            "reportId": report_id,
            "storagePath": object_path,
            "signedUrl": full_signed_url,
            "expiresIn": ttl,
        }

    def delete_report(self, uid: str, report_id: str) -> dict[str, Any]:
        """Delete {uid}/{report_id}.pdf from the private Supabase bucket."""
        self._require_configured()
        object_path = self.build_object_path(uid, report_id)
        url = f"{self.supabase_url}/storage/v1/object/{quote(self.bucket, safe='')}"

        try:
            resp = self.session.delete(
                url,
                headers=self._auth_headers({"Content-Type": "application/json"}),
                json={"prefixes": [object_path]},
                timeout=self.timeout,
            )
        except requests.Timeout as exc:
            raise StorageUpstreamError("Supabase delete timed out.", status_code=504) from exc
        except requests.RequestException as exc:
            logger.error("Supabase delete error: %s", type(exc).__name__)
            raise StorageUpstreamError("Supabase Storage unavailable during delete.", status_code=502) from exc

        if resp.status_code == 404:
            raise StorageNotFoundError(f"Report '{report_id}' not found.")
        if not resp.ok:
            raise StorageUpstreamError(f"Supabase delete failed (HTTP {resp.status_code}).", status_code=502)

        return {
            "deleted": True,
            "reportId": report_id,
            "storagePath": object_path,
        }
