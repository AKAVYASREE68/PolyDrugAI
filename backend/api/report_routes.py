"""Protected report storage endpoints backed by Firebase Auth and Supabase Storage."""

from __future__ import annotations
import io
from flask import Blueprint, current_app, jsonify, request, send_file

from backend.services.firebase_auth_service import (
    AuthenticatedUser,
    FirebaseAuthError,
    ForbiddenError,
)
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
        if not storage.is_configured:
            return jsonify(
                {
                    "configured": False,
                    "bucket": storage.bucket,
                    "message": "SUPABASE_SECRET_KEY is not configured in backend environment.",
                }
            )
        bucket_info = storage.inspect_bucket()
        return jsonify({"configured": True, **bucket_info})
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

        if "file" not in request.files:
            return jsonify({"error": "validation_error", "message": "Missing multipart 'file' field."}), 400

        uploaded = request.files["file"]
        raw_bytes = uploaded.read()
        report_id = request.form.get("reportId")
        prediction_id = request.form.get("predictionId", "")

        storage: SupabaseStorageService = current_app.config["SUPABASE_STORAGE"]
        validated = storage.validate_pdf_upload(
            raw_bytes=raw_bytes,
            filename=uploaded.filename,
            content_type=uploaded.mimetype,
            report_id=report_id,
        )
        result = storage.upload_pdf(target_uid, validated)
        result["predictionId"] = prediction_id
        return jsonify(result), 201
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
        pdf_bytes = storage.download_pdf(target_uid, report_id)
        return send_file(
            io.BytesIO(pdf_bytes),
            mimetype="application/pdf",
            as_attachment=True,
            download_name=f"{report_id}.pdf",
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
