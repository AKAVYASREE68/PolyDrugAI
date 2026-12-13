"""Tests for Firebase ID token verification and private Supabase Storage report endpoints."""

from __future__ import annotations
import io
import json
import os
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
import requests

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app
from backend.services.firebase_auth_service import FirebaseTokenVerifier
from backend.services.supabase_storage_service import SupabaseStorageService


class FakeResponse:
    def __init__(self, status_code: int, body=None, content: bytes = b""):
        self.status_code = status_code
        self._body = body
        self.content = content if content else (json.dumps(body).encode("utf-8") if body is not None else b"")
        self.ok = 200 <= status_code < 300

    def json(self):
        return self._body if self._body is not None else {}


class InMemorySupabaseSession:
    """In-memory mock of Supabase Storage HTTP API enforcing private per-path storage."""

    def __init__(self, mode: str = "normal"):
        self.mode = mode
        self.objects: dict[str, bytes] = {}
        self.last_headers: dict[str, str] = {}

    def _maybe_fail(self):
        if self.mode == "timeout":
            raise requests.Timeout("Simulated Supabase timeout")
        if self.mode == "unavailable":
            raise requests.ConnectionError("Simulated Supabase network outage")

    def get(self, url: str, headers=None, timeout=None):
        self._maybe_fail()
        self.last_headers = dict(headers or {})
        if "/storage/v1/bucket/" in url:
            return FakeResponse(
                200,
                {
                    "name": "polydrug-reports",
                    "public": False,
                    "file_size_limit": 15728640,
                    "allowed_mime_types": ["application/pdf"],
                },
            )
        if "/storage/v1/object/authenticated/" in url:
            path = url.split("/storage/v1/object/authenticated/polydrug-reports/")[1]
            if path not in self.objects:
                return FakeResponse(404, {"error": "not_found"})
            return FakeResponse(200, content=self.objects[path])
        return FakeResponse(404, {"error": "unknown"})

    def post(self, url: str, headers=None, data=None, json=None, timeout=None):
        self._maybe_fail()
        self.last_headers = dict(headers or {})
        if "/storage/v1/object/list/polydrug-reports" in url:
            prefix = (json or {}).get("prefix", "")
            matched = []
            for key, blob in self.objects.items():
                if key.startswith(prefix):
                    name = key[len(prefix):]
                    matched.append(
                        {
                            "name": name,
                            "created_at": "2026-12-12T10:00:00Z",
                            "metadata": {"mimetype": "application/pdf", "size": len(blob)},
                        }
                    )
            return FakeResponse(200, matched)

        if "/storage/v1/object/sign/polydrug-reports/" in url:
            path = url.split("/storage/v1/object/sign/polydrug-reports/")[1]
            if path not in self.objects:
                return FakeResponse(404, {"error": "not_found"})
            return FakeResponse(200, {"signedURL": f"/object/sign/polydrug-reports/{path}?token=shortlived"})

        if "/storage/v1/object/polydrug-reports/" in url:
            path = url.split("/storage/v1/object/polydrug-reports/")[1]
            self.objects[path] = bytes(data)
            return FakeResponse(200, {"Key": f"polydrug-reports/{path}"})

        return FakeResponse(400, {"error": "bad_request"})

    def delete(self, url: str, headers=None, json=None, timeout=None):
        self._maybe_fail()
        self.last_headers = dict(headers or {})
        prefixes = (json or {}).get("prefixes", [])
        deleted_any = False
        for p in prefixes:
            if p in self.objects:
                del self.objects[p]
                deleted_any = True
        if not deleted_any:
            return FakeResponse(404, {"error": "not_found"})
        return FakeResponse(200, [{"name": prefixes[0]}])


def fake_verify_token(token: str, _request, audience: str):
    assert audience == "polydrugai"
    if token == "token-user-a":
        return {"uid": "uid_researcher_a", "email": "a@lab.org", "role": "researcher"}
    if token == "token-user-b":
        return {"uid": "uid_researcher_b", "email": "b@lab.org", "role": "researcher"}
    if token == "token-admin":
        return {"uid": "uid_admin_1", "email": "admin@lab.org", "role": "admin", "admin": True}
    raise ValueError("Invalid token")


@pytest.fixture()
def report_env():
    session = InMemorySupabaseSession()
    storage = SupabaseStorageService(
        supabase_url="https://oiswayqphopjvybxfhry.supabase.co",
        secret_key="test-server-secret-only",
        bucket="polydrug-reports",
        timeout_seconds=5.0,
        http_session=session,
    )
    verifier = FirebaseTokenVerifier(project_id="polydrugai", verify_fn=fake_verify_token)
    app = create_app(firebase_verifier=verifier, supabase_storage=storage)
    app.config["TESTING"] = True
    return SimpleNamespace(client=app.test_client(), session=session, storage=storage)


VALID_PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"


def test_upload_list_download_signed_url_and_delete_pdf(report_env):
    c = report_env.client
    headers_a = {"Authorization": "Bearer token-user-a"}

    # Upload
    up = c.post(
        "/api/reports/upload",
        headers=headers_a,
        data={
            "reportId": "rep_valid_001",
            "predictionId": "pred_123",
            "file": (io.BytesIO(VALID_PDF_BYTES), "release_study.pdf", "application/pdf"),
        },
        content_type="multipart/form-data",
    )
    assert up.status_code == 201
    up_json = up.get_json()
    assert up_json["reportId"] == "rep_valid_001"
    assert up_json["ownerUid"] == "uid_researcher_a"
    assert up_json["storagePath"] == "uid_researcher_a/rep_valid_001.pdf"
    assert up_json["contentType"] == "application/pdf"
    assert up_json["fileSize"] == len(VALID_PDF_BYTES)
    assert up_json["predictionId"] == "pred_123"
    assert "uid_researcher_a/rep_valid_001.pdf" in report_env.session.objects

    # List
    lst = c.get("/api/reports", headers=headers_a)
    assert lst.status_code == 200
    assert len(lst.get_json()["reports"]) == 1

    # Download streamed through Flask
    dl = c.get("/api/reports/rep_valid_001/download", headers=headers_a)
    assert dl.status_code == 200
    assert dl.mimetype == "application/pdf"
    assert dl.data == VALID_PDF_BYTES

    # Signed URL
    signed = c.get("/api/reports/rep_valid_001/signed-url?expiresIn=90", headers=headers_a)
    assert signed.status_code == 200
    assert "https://oiswayqphopjvybxfhry.supabase.co/storage/v1/object/sign/" in signed.get_json()["signedUrl"]

    # Delete
    dele = c.delete("/api/reports/rep_valid_001", headers=headers_a)
    assert dele.status_code == 200
    assert dele.get_json()["deleted"] is True
    assert "uid_researcher_a/rep_valid_001.pdf" not in report_env.session.objects


def test_invalid_pdf_and_size_over_15mb_rejected(report_env):
    c = report_env.client
    headers_a = {"Authorization": "Bearer token-user-a"}

    # Bad extension
    r_ext = c.post(
        "/api/reports/upload",
        headers=headers_a,
        data={"file": (io.BytesIO(VALID_PDF_BYTES), "notes.txt", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert r_ext.status_code == 400

    # Bad MIME
    r_mime = c.post(
        "/api/reports/upload",
        headers=headers_a,
        data={"file": (io.BytesIO(VALID_PDF_BYTES), "report.pdf", "text/plain")},
        content_type="multipart/form-data",
    )
    assert r_mime.status_code == 400

    # Spoofed MIME/extension without %PDF- magic header
    r_magic = c.post(
        "/api/reports/upload",
        headers=headers_a,
        data={"file": (io.BytesIO(b"<html>not a pdf</html>"), "fake.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert r_magic.status_code == 400

    # Larger than 15 MB
    oversized = b"%PDF-1.4\n" + (b"0" * (15 * 1024 * 1024 + 10))
    r_big = c.post(
        "/api/reports/upload",
        headers=headers_a,
        data={"file": (io.BytesIO(oversized), "huge.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert r_big.status_code == 413

    # Path traversal in reportId
    r_trav = c.post(
        "/api/reports/upload",
        headers=headers_a,
        data={
            "reportId": "../other_uid/hack",
            "file": (io.BytesIO(VALID_PDF_BYTES), "ok.pdf", "application/pdf"),
        },
        content_type="multipart/form-data",
    )
    assert r_trav.status_code == 400


def test_missing_and_invalid_firebase_tokens_rejected(report_env):
    c = report_env.client
    assert c.get("/api/reports").status_code == 401
    assert c.post("/api/reports/upload").status_code == 401
    assert c.get("/api/reports/rep_0001/download").status_code == 401
    assert c.delete("/api/reports/rep_0001").status_code == 401

    bad = {"Authorization": "Bearer forged-token"}
    assert c.get("/api/reports", headers=bad).status_code == 401
    assert c.get("/api/reports/storage-status", headers=bad).status_code == 401


def test_cross_user_access_rejected_and_admin_allowed(report_env):
    c = report_env.client
    headers_a = {"Authorization": "Bearer token-user-a"}
    headers_b = {"Authorization": "Bearer token-user-b"}
    headers_admin = {"Authorization": "Bearer token-admin"}

    # Upload as user A
    up = c.post(
        "/api/reports/upload",
        headers=headers_a,
        data={
            "reportId": "rep_user_a_01",
            "file": (io.BytesIO(VALID_PDF_BYTES), "a.pdf", "application/pdf"),
        },
        content_type="multipart/form-data",
    )
    assert up.status_code == 201

    # User B cannot access user A's folder directly or via ownerUid override
    assert c.get("/api/reports/rep_user_a_01/download", headers=headers_b).status_code == 404
    assert c.get("/api/reports/rep_user_a_01/download?ownerUid=uid_researcher_a", headers=headers_b).status_code == 403
    assert c.delete("/api/reports/rep_user_a_01?ownerUid=uid_researcher_a", headers=headers_b).status_code == 403
    assert c.get("/api/reports?ownerUid=uid_researcher_a", headers=headers_b).status_code == 403

    # Verified admin can inspect user A's report
    adm_dl = c.get("/api/reports/rep_user_a_01/download?ownerUid=uid_researcher_a", headers=headers_admin)
    assert adm_dl.status_code == 200
    assert adm_dl.data == VALID_PDF_BYTES


def test_supabase_timeout_unavailable_and_missing_secret():
    verifier = FirebaseTokenVerifier(project_id="polydrugai", verify_fn=fake_verify_token)
    headers_a = {"Authorization": "Bearer token-user-a"}

    # Timeout -> 504
    app_to = create_app(
        firebase_verifier=verifier,
        supabase_storage=SupabaseStorageService(
            supabase_url="https://oiswayqphopjvybxfhry.supabase.co",
            secret_key="test-secret",
            bucket="polydrug-reports",
            http_session=InMemorySupabaseSession(mode="timeout"),
        ),
    )
    r_to = app_to.test_client().post(
        "/api/reports/upload",
        headers=headers_a,
        data={"file": (io.BytesIO(VALID_PDF_BYTES), "t.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert r_to.status_code == 504

    # Unavailable -> 502
    app_down = create_app(
        firebase_verifier=verifier,
        supabase_storage=SupabaseStorageService(
            supabase_url="https://oiswayqphopjvybxfhry.supabase.co",
            secret_key="test-secret",
            bucket="polydrug-reports",
            http_session=InMemorySupabaseSession(mode="unavailable"),
        ),
    )
    assert app_down.test_client().get("/api/reports", headers=headers_a).status_code == 502

    # Unconfigured secret -> 503
    app_unconf = create_app(
        firebase_verifier=verifier,
        supabase_storage=SupabaseStorageService(
            supabase_url="https://oiswayqphopjvybxfhry.supabase.co",
            secret_key="",
            bucket="polydrug-reports",
        ),
    )
    r_unconf = app_unconf.test_client().post(
        "/api/reports/upload",
        headers=headers_a,
        data={"file": (io.BytesIO(VALID_PDF_BYTES), "u.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert r_unconf.status_code == 503


def test_firestore_metadata_schema_consistency(report_env):
    """Verify Flask upload response yields exact Firestore reports/{reportId} schema."""
    up = report_env.client.post(
        "/api/reports/upload",
        headers={"Authorization": "Bearer token-user-a"},
        data={
            "reportId": "rep_meta_check",
            "predictionId": "pred_999",
            "file": (io.BytesIO(VALID_PDF_BYTES), "study.pdf", "application/pdf"),
        },
        content_type="multipart/form-data",
    )
    assert up.status_code == 201
    meta = up.get_json()
    required_firestore_fields = {
        "reportId",
        "ownerUid",
        "fileName",
        "storagePath",
        "contentType",
        "fileSize",
        "predictionId",
    }
    assert required_firestore_fields.issubset(meta.keys())
    assert meta["storagePath"] == f"{meta['ownerUid']}/{meta['reportId']}.pdf"
    assert meta["contentType"] == "application/pdf"
    assert 0 < meta["fileSize"] <= 15 * 1024 * 1024


def test_storage_status_diagnostics_and_dotenv_bom_loading(tmp_path, monkeypatch, report_env):
    """Verify safe boolean diagnostics never leak secrets and UTF-8 BOM/quoted .env parses cleanly."""
    from backend.config.settings import _parse_dotenv_file

    env_file = tmp_path / ".env"
    env_file.write_text(
        '\ufeff# sample\nexport SUPABASE_BUCKET="custom-bucket"\nSUPABASE_SECRET_KEY=\'dummy-test-value\'\n',
        encoding="utf-8",
    )
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "  ")
    monkeypatch.delenv("SUPABASE_BUCKET", raising=False)
    _parse_dotenv_file(env_file)
    assert os.environ["SUPABASE_BUCKET"] == "custom-bucket"
    assert os.environ["SUPABASE_SECRET_KEY"] == "dummy-test-value"

    res = report_env.client.get("/api/reports/storage-status", headers={"Authorization": "Bearer token-user-a"})
    assert res.status_code == 200
    payload = res.get_json()
    assert payload["configured"] is True
    assert payload["diagnostics"] == {
        "SUPABASE_URL_configured": True,
        "SUPABASE_SECRET_KEY_configured": True,
        "SUPABASE_BUCKET_configured": True,
    }
    serialized = json.dumps(payload)
    assert "test-secret" not in serialized
    assert "dummy-test-value" not in serialized
