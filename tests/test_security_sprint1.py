"""Sprint 1 security regression tests for PolyDrug AI.

Covers:
1. Empty FIREBASE_PROJECT_ID startup rejection & standardized Admin RBAC (custom claims + Firestore role).
2. Cross-user access rejection for ordinary researchers across all report/admin routes.
3. Strict request-size limits (413 JSON & streaming PDF upload early abort).
4. Streaming PDF download chunking & >15 MB upstream safeguard.
5. Sliding-window API rate limiting (429 + Retry-After + OPTIONS preflight exemption).
6. Local firestore.rules invariants across all 5 ownerUid collections.
"""

from __future__ import annotations
import io
import re
import sys
from pathlib import Path

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app
from backend.services.firebase_auth_service import FirebaseTokenVerifier
from backend.services.rate_limiter import SlidingWindowRateLimiter
from backend.services.supabase_storage_service import SupabaseStorageService
from tests.test_supabase_reports import FakeResponse, InMemorySupabaseSession, VALID_PDF_BYTES


class ChunkTrackingStream:
    """Binary stream that tracks total bytes actually read by the server."""

    def __init__(self, chunks: list[bytes]) -> None:
        self._stream = io.BytesIO(b"".join(chunks))
        self.bytes_read = 0

    def read(self, size: int = -1) -> bytes:
        data = self._stream.read(size)
        self.bytes_read += len(data)
        return data


class StreamingChunkSupabaseSession(InMemorySupabaseSession):
    """Supabase mock supporting chunked streaming response with headers and close tracking."""

    def __init__(self, oversized_header: bool = False) -> None:
        super().__init__()
        self.oversized_header = oversized_header
        self.closed = False

    def get(self, url: str, headers=None, timeout=None, stream: bool = False):
        if "/storage/v1/object/authenticated/" in url:
            path = url.split("/storage/v1/object/authenticated/polydrug-reports/")[1]
            if path not in self.objects:
                return FakeResponse(404, {"error": "not_found"})
            payload = self.objects[path]

            class _StreamResp:
                def __init__(self, outer, data: bytes) -> None:
                    self._outer = outer
                    self._data = data
                    self.status_code = 200
                    self.ok = True
                    self.headers = {
                        "Content-Length": str((16 * 1024 * 1024) if outer.oversized_header else len(data))
                    }

                def iter_content(self, chunk_size: int = 4096):
                    for idx in range(0, len(self._data), chunk_size):
                        yield self._data[idx : idx + chunk_size]

                def close(self) -> None:
                    self._outer.closed = True

            return _StreamResp(self, payload)
        return super().get(url, headers=headers, timeout=timeout)


def _make_app_with_rbac(session=None):
    session = session or StreamingChunkSupabaseSession()
    storage = SupabaseStorageService(
        supabase_url="https://oiswayqphopjvybxfhry.supabase.co",
        secret_key="test-server-secret-only",
        bucket="polydrug-reports",
        timeout_seconds=5.0,
        http_session=session,
    )

    def verify_fn(token: str, _req, audience: str):
        assert audience == "polydrugai"
        if token == "token-researcher-a":
            return {"uid": "uid_res_a", "email": "a@lab.org"}
        if token == "token-researcher-b":
            return {"uid": "uid_res_b", "email": "b@lab.org"}
        if token == "token-claim-admin":
            return {"uid": "uid_claim_admin", "email": "admin@lab.org", "role": "admin", "admin": True}
        if token == "token-fs-admin":
            # No custom claim in token; promoted via Firestore users/{uid}.role
            return {"uid": "uid_fs_admin", "email": "fsadmin@lab.org"}
        if token == "token-fs-error":
            return {"uid": "uid_fs_err", "email": "err@lab.org"}
        raise ValueError("Invalid token")

    def role_lookup_fn(uid: str, _token: str) -> str | None:
        if uid == "uid_fs_admin":
            return "admin"
        if uid == "uid_fs_err":
            raise RuntimeError("Simulated Firestore REST outage")
        return "researcher"

    verifier = FirebaseTokenVerifier(
        project_id="polydrugai",
        verify_fn=verify_fn,
        role_lookup_fn=role_lookup_fn,
    )
    limiter = SlidingWindowRateLimiter()
    app = create_app(firebase_verifier=verifier, supabase_storage=storage, rate_limiter=limiter)
    app.config["TESTING"] = True
    return app, session, storage


def test_empty_firebase_project_id_rejected():
    with pytest.raises(ValueError, match="FIREBASE_PROJECT_ID"):
        FirebaseTokenVerifier(project_id="")
    with pytest.raises(ValueError, match="FIREBASE_PROJECT_ID"):
        FirebaseTokenVerifier(project_id="   ")


def test_standardized_admin_authorization_and_cross_user_isolation():
    app, session, _storage = _make_app_with_rbac()
    c = app.test_client()

    # Researcher A uploads a private report
    up = c.post(
        "/api/reports/upload",
        headers={"Authorization": "Bearer token-researcher-a"},
        data={
            "reportId": "rep_sec_001",
            "file": (io.BytesIO(VALID_PDF_BYTES), "report.pdf", "application/pdf"),
        },
        content_type="multipart/form-data",
    )
    assert up.status_code == 201

    # Ordinary researcher B cannot access /api/admin/status or any of Researcher A's report routes
    assert c.get("/api/admin/status", headers={"Authorization": "Bearer token-researcher-b"}).status_code == 403
    assert c.get("/api/reports?ownerUid=uid_res_a", headers={"Authorization": "Bearer token-researcher-b"}).status_code == 403
    assert (
        c.get(
            "/api/reports/rep_sec_001/download?ownerUid=uid_res_a",
            headers={"Authorization": "Bearer token-researcher-b"},
        ).status_code
        == 403
    )
    assert (
        c.get(
            "/api/reports/rep_sec_001/signed-url?ownerUid=uid_res_a",
            headers={"Authorization": "Bearer token-researcher-b"},
        ).status_code
        == 403
    )
    assert (
        c.delete(
            "/api/reports/rep_sec_001?ownerUid=uid_res_a",
            headers={"Authorization": "Bearer token-researcher-b"},
        ).status_code
        == 403
    )
    assert (
        c.post(
            "/api/reports/upload",
            headers={"Authorization": "Bearer token-researcher-b"},
            data={
                "ownerUid": "uid_res_a",
                "reportId": "rep_tamper",
                "file": (io.BytesIO(VALID_PDF_BYTES), "evil.pdf", "application/pdf"),
            },
            content_type="multipart/form-data",
        ).status_code
        == 403
    )

    # Firestore lookup failure fails closed (remains ordinary researcher -> 403)
    assert c.get("/api/admin/status", headers={"Authorization": "Bearer token-fs-error"}).status_code == 403

    # Custom-claim admin succeeds with role_source="custom_claim"
    claim_status = c.get("/api/admin/status", headers={"Authorization": "Bearer token-claim-admin"})
    assert claim_status.status_code == 200
    assert claim_status.get_json()["role_source"] == "custom_claim"

    # Firestore-promoted admin ALSO succeeds with role_source="firestore" and can inspect reports
    fs_status = c.get("/api/admin/status", headers={"Authorization": "Bearer token-fs-admin"})
    assert fs_status.status_code == 200
    fs_json = fs_status.get_json()
    assert fs_json["authorized"] is True
    assert fs_json["role_source"] == "firestore"

    admin_list = c.get(
        "/api/reports?ownerUid=uid_res_a",
        headers={"Authorization": "Bearer token-fs-admin"},
    )
    assert admin_list.status_code == 200
    assert len(admin_list.get_json()["reports"]) == 1
    assert "uid_res_a/rep_sec_001.pdf" in session.objects


def test_request_size_limits_and_streaming_upload_download():
    app, session, storage = _make_app_with_rbac()
    c = app.test_client()

    # 1. Global JSON cap rejects >1 MB predict payloads with 413 JSON before inference
    app.config["MAX_JSON_REQUEST_BYTES"] = 512
    oversized_json = c.post(
        "/api/predict",
        json={"model_name": "LightGBM", "padding": "x" * 1024},
    )
    assert oversized_json.status_code == 413
    assert oversized_json.get_json()["error"] == "payload_too_large"
    app.config["MAX_JSON_REQUEST_BYTES"] = 1024 * 1024

    # 2. Global MAX_CONTENT_LENGTH rejects >16 MB multipart upload with JSON 413
    app.config["MAX_CONTENT_LENGTH"] = 2048
    too_big_http = c.post(
        "/api/reports/upload",
        headers={"Authorization": "Bearer token-researcher-a"},
        data={
            "reportId": "rep_big_http",
            "file": (io.BytesIO(VALID_PDF_BYTES + b"A" * 4096), "big.pdf", "application/pdf"),
        },
        content_type="multipart/form-data",
    )
    assert too_big_http.status_code == 413
    assert too_big_http.get_json()["error"] == "payload_too_large"
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024

    # 3. Streaming upload validator aborts early on >max_bytes without reading whole stream
    stream_200kb = ChunkTrackingStream([VALID_PDF_BYTES, b"X" * (200 * 1024)])
    from backend.services.supabase_storage_service import StorageValidationError

    with pytest.raises(StorageValidationError) as exc_info:
        storage.validate_pdf_stream(
            stream=stream_200kb,
            filename="oversize.pdf",
            content_type="application/pdf",
            report_id="rep_stream_limit",
            max_bytes=32 * 1024,
            chunk_size=16 * 1024,
        )
    assert exc_info.value.status_code == 413
    assert stream_200kb.bytes_read <= 48 * 1024  # Stopped early instead of reading 200 KB

    # 4. Streaming upload aborts on invalid PDF magic header on first chunk
    bad_stream = ChunkTrackingStream([b"NOTPDF" + b"Z" * (128 * 1024)])
    with pytest.raises(StorageValidationError) as bad_exc:
        storage.validate_pdf_stream(
            stream=bad_stream,
            filename="bad.pdf",
            content_type="application/pdf",
            chunk_size=8 * 1024,
        )
    assert bad_exc.value.status_code == 400
    assert bad_stream.bytes_read == 8 * 1024

    # 5. Streaming download streams PDF bytes cleanly and closes upstream response
    large_pdf = VALID_PDF_BYTES + (b"0" * 20000)
    session.objects["uid_res_a/rep_stream_dl.pdf"] = large_pdf
    dl = c.get(
        "/api/reports/rep_stream_dl/download",
        headers={"Authorization": "Bearer token-researcher-a"},
    )
    assert dl.status_code == 200
    assert dl.data == large_pdf
    assert dl.headers["Cache-Control"] == "private, no-store"
    assert 'filename="rep_stream_dl.pdf"' in dl.headers["Content-Disposition"]
    assert session.closed is True

    # 6. Download refuses oversized upstream Content-Length > 15 MB
    session.oversized_header = True
    oversized_dl = c.get(
        "/api/reports/rep_stream_dl/download",
        headers={"Authorization": "Bearer token-researcher-a"},
    )
    assert oversized_dl.status_code == 413


def test_api_rate_limiting_enforced_with_headers_and_preflight_exempt():
    app, _, _ = _make_app_with_rbac()
    app.config["RATELIMIT_ENABLED"] = True
    app.config["RATE_LIMIT_READ_MAX"] = 2
    app.config["RATE_LIMIT_PREDICT_MAX"] = 1
    app.config["RATE_LIMIT_WINDOW_SECONDS"] = 60
    c = app.test_client()

    # Read scope allows 2 requests per IP, rejects 3rd with 429
    r1 = c.get("/api/health", headers={"X-Forwarded-For": "203.0.113.10"})
    assert r1.status_code == 200
    assert r1.headers["X-RateLimit-Limit"] == "2"
    assert r1.headers["X-RateLimit-Remaining"] == "1"

    r2 = c.get("/api/health", headers={"X-Forwarded-For": "203.0.113.10"})
    assert r2.status_code == 200
    assert r2.headers["X-RateLimit-Remaining"] == "0"

    r3 = c.get("/api/health", headers={"X-Forwarded-For": "203.0.113.10"})
    assert r3.status_code == 429
    assert r3.get_json()["error"] == "rate_limit_exceeded"
    assert int(r3.headers["Retry-After"]) >= 1

    # CORS OPTIONS preflight is never blocked by rate limits
    opt = c.options("/api/health", headers={"X-Forwarded-For": "203.0.113.10"})
    assert opt.status_code == 200

    # Different client IP has independent quota
    r_other = c.get("/api/health", headers={"X-Forwarded-For": "203.0.113.99"})
    assert r_other.status_code == 200


def test_firestore_rules_harden_owner_uid_immutability_and_admin_standardization():
    rules_path = PROJECT_ROOT / "firebase" / "firestore.rules"
    rules_text = rules_path.read_text(encoding="utf-8")

    # Standardized admin check supports both custom token claims and Firestore users/{uid}.role
    assert "request.auth.token.admin == true" in rules_text
    assert "request.auth.token.role == 'admin'" in rules_text
    assert ".data.role == 'admin'" in rules_text

    # Immutable ownerUid check helper exists and is enforced on all 5 user-owned collections
    assert "function isOwnerUidImmutable()" in rules_text
    assert "request.resource.data.ownerUid == resource.data.ownerUid" in rules_text

    for collection_name in ("drugs", "polymers", "formulations", "predictions", "reports"):
        pattern = rf"match /{collection_name}/\{{[^}}]+\}}\s*\{{(?P<body>.*?)\n    \}}"
        match = re.search(pattern, rules_text, re.DOTALL)
        assert match is not None, f"Missing match block for {collection_name}"
        body = match.group("body")
        assert "isOwnerUidImmutable()" in body, f"{collection_name} update rule must enforce isOwnerUidImmutable()"
        assert "isValidOwnerOnCreate()" in body, f"{collection_name} create rule must enforce ownerUid == request.auth.uid"

    # Reports collection enforces storagePath binding and schema validation on both create and update
    reports_match = re.search(r"match /reports/\{reportId\}\s*\{(?P<body>.*?)\n    \}", rules_text, re.DOTALL)
    assert reports_match is not None
    reports_body = reports_match.group("body")
    assert "isValidReportSchema(request.auth.uid, reportId)" in reports_body
    assert "isValidReportSchema(resource.data.ownerUid, reportId)" in reports_body
    assert "expectedOwnerUid + '/' + request.resource.data.reportId + '.pdf'" in rules_text
