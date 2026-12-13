"""Protected report storage endpoints backed by Firebase Auth and Supabase Storage."""

from __future__ import annotations
from flask import Blueprint, Response, current_app, jsonify, request, stream_with_context

from backend.config.settings import MAX_REQUEST_CONTENT_BYTES
from backend.services.firebase_auth_service import (
    AuthenticatedUser,
    FirebaseAuthError,
    ForbiddenError,
)
from backend.services.quota_service import QuotaExceededError, QuotaService
from backend.services.supabase_storage_service import StorageError, SupabaseStorageService

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


def _authenticate() -> AuthenticatedUser:
    verifier = current_app.config["FIREBASE_VERIFIER"]
    return verifier.verify_header(request.headers.get("Authorization"))


def _resolve_target_uid(auth_user: AuthenticatedUser, requested_uid: str | None) -> str:
    """Prevent cross-user file access unless verified admin explicitly requests target UID."""
    if not requested_uid or requested_uid == auth_user.uid:
        return auth_user.uid
    if auth_user.is_admin:
        return requested_uid
    raise ForbiddenError("Cross-user report access is forbidden.")


@reports_bp.get("/storage-status")
def storage_status():
    """Return non-secret Supabase bucket configuration status for authenticated users."""
    try:
        _authenticate()
        storage: SupabaseStorageService = current_app.config["SUPABASE_STORAGE"]
        diag = storage.diagnostics()
        if not storage.is_configured:
            return jsonify(
                {
                    "configured": False,
                    "bucket": storage.bucket,
                    "diagnostics": diag,
                    "message": "SUPABASE_SECRET_KEY is not configured in backend environment.",
                }
            )
        bucket_info = storage.inspect_bucket()
        return jsonify({"configured": True, "diagnostics": diag, **bucket_info})
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401
    except StorageError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code


@reports_bp.get("")
def list_reports():
    """List PDF reports belonging to the authenticated user."""
    try:
        auth_user = _authenticate()
        target_uid = _resolve_target_uid(auth_user, request.args.get("ownerUid"))
        storage: SupabaseStorageService = current_app.config["SUPABASE_STORAGE"]
        items = storage.list_user_reports(target_uid)
        return jsonify({"ownerUid": target_uid, "reports": items})
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401
    except ForbiddenError as exc:
        return jsonify({"error": "forbidden", "message": str(exc)}), 403
    except StorageError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code


@reports_bp.post("/upload")
def upload_report():
    """Validate PDF upload and store under {uid}/{report_id}.pdf in Supabase Storage."""
    try:
        auth_user = _authenticate()
        target_uid = _resolve_target_uid(auth_user, request.form.get("ownerUid"))

        if request.content_length is not None and request.content_length > MAX_REQUEST_CONTENT_BYTES:
            return (
                jsonify(
                    {
                        "error": "payload_too_large",
                        "message": "Request payload exceeds the 16 MB upload size limit.",
                    }
                ),
                413,
            )

        if "file" not in request.files:
            return jsonify({"error": "validation_error", "message": "Missing multipart 'file' field."}), 400

        uploaded = request.files["file"]
        report_id = request.form.get("reportId")
        prediction_id = request.form.get("predictionId", "")

        storage: SupabaseStorageService = current_app.config["SUPABASE_STORAGE"]
        validated = storage.validate_pdf_stream(
            stream=uploaded.stream,
            filename=uploaded.filename,
            content_type=uploaded.mimetype,
            report_id=report_id,
        )
        if current_app.config.get("QUOTA_ENFORCEMENT_ENABLED", not current_app.config.get("TESTING", False)):
            quota_service: QuotaService = current_app.config["QUOTA_SERVICE"]
            policy = quota_service.get_policy(auth_user)
            forwarded = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
            client_ip = forwarded or request.remote_addr or "unknown"
            quota_service.check_and_consume(
                action="pdf_upload",
                limit=policy.daily_pdf_uploads,
                auth_user=auth_user,
                guest_id=None,
                client_ip=client_ip,
            )
        result = storage.upload_pdf(target_uid, validated)
        result["predictionId"] = prediction_id
        return jsonify(result), 201
    except QuotaExceededError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401
    except ForbiddenError as exc:
        return jsonify({"error": "forbidden", "message": str(exc)}), 403
    except StorageError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code


@reports_bp.get("/<report_id>/download")
def download_report(report_id: str):
    """Stream private PDF bytes securely through Flask for authenticated owner/admin."""
    try:
        auth_user = _authenticate()
        target_uid = _resolve_target_uid(auth_user, request.args.get("ownerUid"))
        storage: SupabaseStorageService = current_app.config["SUPABASE_STORAGE"]
        safe_report_id = storage.validate_report_id(report_id)
        chunk_iter, content_length = storage.download_pdf_stream(target_uid, safe_report_id)
        headers = {
            "Content-Disposition": f'attachment; filename="{safe_report_id}.pdf"',
            "Cache-Control": "private, no-store",
        }
        if content_length is not None:
            headers["Content-Length"] = str(content_length)
        return Response(
            stream_with_context(chunk_iter),
            mimetype="application/pdf",
            headers=headers,
        )
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401
    except ForbiddenError as exc:
        return jsonify({"error": "forbidden", "message": str(exc)}), 403
    except StorageError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code


@reports_bp.get("/<report_id>/signed-url")
def get_signed_url(report_id: str):
    """Return a short-lived Supabase signed download URL for {uid}/{report_id}.pdf."""
    try:
        auth_user = _authenticate()
        target_uid = _resolve_target_uid(auth_user, request.args.get("ownerUid"))
        expires_in = request.args.get("expiresIn", 120, type=int)
        storage: SupabaseStorageService = current_app.config["SUPABASE_STORAGE"]
        data = storage.create_signed_url(target_uid, report_id, expires_in=expires_in)
        return jsonify(data)
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401
    except ForbiddenError as exc:
        return jsonify({"error": "forbidden", "message": str(exc)}), 403
    except StorageError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code


@reports_bp.delete("/<report_id>")
def delete_report(report_id: str):
    """Delete {uid}/{report_id}.pdf from Supabase Storage."""
    try:
        auth_user = _authenticate()
        target_uid = _resolve_target_uid(auth_user, request.args.get("ownerUid"))
        storage: SupabaseStorageService = current_app.config["SUPABASE_STORAGE"]
        result = storage.delete_report(target_uid, report_id)
        return jsonify(result)
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401
    except ForbiddenError as exc:
        return jsonify({"error": "forbidden", "message": str(exc)}), 403
    except StorageError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code
