"""HTTP endpoints for PolyDrug AI prediction, comparison, and reference catalog."""

from __future__ import annotations
import json
from typing import Any
from flask import Blueprint, current_app, jsonify, request

from backend.services.firebase_auth_service import AuthenticatedUser, FirebaseAuthError
from backend.services.prediction_service import ModelNotFoundError, ValidationError
from backend.services.quota_service import QuotaExceededError, QuotaService

api_bp = Blueprint("api", __name__, url_prefix="/api")


def _exc_message(exc: Exception) -> str:
    return str(exc.args[0]) if exc.args else str(exc)


def _reject_non_finite_json(token: str) -> Any:
    raise ValueError(f"Invalid non-finite JSON token '{token}' (NaN and Infinity are not allowed).")


def _parse_json_object() -> tuple[dict[str, Any] | None, tuple[Any, int] | None]:
    """Parse and validate a JSON object body with informative HTTP 400 error details."""
    if not request.is_json:
        return None, (
            jsonify(
                {
                    "error": "invalid_content_type",
                    "message": "Request Content-Type must be 'application/json'.",
                }
            ),
            400,
        )
    raw_body = request.get_data(as_text=True)
    if not raw_body or not raw_body.strip():
        return None, (
            jsonify(
                {
                    "error": "validation_error",
                    "message": "Request body must be a non-empty JSON object.",
                }
            ),
            400,
        )
    try:
        parsed = json.loads(raw_body, parse_constant=_reject_non_finite_json)
    except (ValueError, TypeError) as exc:
        return None, (
            jsonify(
                {
                    "error": "invalid_json",
                    "message": f"Request body must be valid JSON: {exc}",
                }
            ),
            400,
        )
    if not isinstance(parsed, dict):
        return None, (
            jsonify(
                {
                    "error": "validation_error",
                    "message": "Request JSON body must be an object.",
                }
            ),
            400,
        )
    return parsed, None


def _client_ip() -> str:
    forwarded = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
    return forwarded or request.remote_addr or "unknown"


def _extract_guest_token() -> str | None:
    return request.headers.get("X-Guest-Token") or request.cookies.get("polydrug_guest_sid")


def _optional_auth() -> AuthenticatedUser | None:
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.strip():
        return None
    verifier = current_app.config["FIREBASE_VERIFIER"]
    return verifier.verify_header(auth_header)


def _quota_enforced() -> bool:
    return bool(current_app.config.get("QUOTA_ENFORCEMENT_ENABLED", not current_app.config.get("TESTING", False)))


@api_bp.get("/health")
def health():
    """Return service readiness and loaded model summary."""
    registry = current_app.config["MODEL_REGISTRY"]
    models = registry.list_models()
    return jsonify(
        {
            "status": "ok",
            "service": "PolyDrug AI ML Prediction API",
            "models_loaded": sum(1 for m in models if m["loaded"]),
            "total_models": len(models),
            "default_model": registry.default_model_name,
        }
    )


@api_bp.get("/models")
def get_models():
    """Return all 7 original Ablation C models and verified MODEL_CARD.md metrics."""
    registry = current_app.config["MODEL_REGISTRY"]
    resp = jsonify(
        {
            "default_model": registry.default_model_name,
            "domain": "PLGA microparticles cumulative drug release (fraction 0-1, Time > 1.0 day)",
            "attribution": {
                "source_repository": "https://github.com/Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI",
                "commit_hash": "e04529edbf4b07b1780fc99185f696c25f215ff3",
                "authors": "Hasan Alabsi, Ahmad Zuhier Mohammad Bahlool, Abdelrahman Bizzari (RCSI / Pharmaceutical-ML-lab)",
            },
            "models": registry.list_models(),
        }
    )
    resp.headers["Cache-Control"] = "public, max-age=300"
    return resp


@api_bp.get("/access/quota")
def get_access_quota():
    """Return server-enforced tier policy and remaining quota for Guest or authenticated user."""
    try:
        auth_user = _optional_auth()
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401

    quota_service: QuotaService = current_app.config["QUOTA_SERVICE"]
    info = quota_service.describe_access(
        auth_user=auth_user,
        supplied_guest_token=_extract_guest_token(),
        client_ip=_client_ip(),
    )
    resp = jsonify(info)
    if auth_user is None and info.get("guest_token"):
        resp.set_cookie(
            "polydrug_guest_sid",
            info["guest_token"],
            httponly=True,
            samesite="Lax",
            max_age=86400,
        )
    resp.headers["Cache-Control"] = "private, no-store"
    return resp


@api_bp.get("/reference/datasets")
def get_reference_datasets():
    """Return dataset stats, observed feature bounds, drugs, polymers, and presets."""
    ref = current_app.config["REFERENCE_SERVICE"]
    resp = jsonify(
        {
            "summary": ref.get_summary(),
            "bounds": ref.get_bounds(),
            "presets": ref.get_presets(),
            "drugs": ref.list_drugs(),
            "polymers": ref.list_polymers(),
        }
    )
    resp.headers["Cache-Control"] = "public, max-age=300"
    return resp


@api_bp.get("/reference/formulations/<int:formulation_id>")
def get_reference_formulation(formulation_id: int):
    """Return descriptors and experimental release points for a dataset formulation."""
    ref = current_app.config["REFERENCE_SERVICE"]
    try:
        data = ref.get_formulation(formulation_id)
        resp = jsonify(data)
        resp.headers["Cache-Control"] = "public, max-age=300"
        return resp
    except KeyError as exc:
        return jsonify({"error": "not_found", "message": _exc_message(exc)}), 404


@api_bp.post("/predict")
def predict():
    """Predict cumulative drug release for a PLGA formulation across time points."""
    try:
        auth_user = _optional_auth()
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401

    payload, err_resp = _parse_json_object()
    if err_resp is not None:
        return err_resp

    service = current_app.config["PREDICTION_SERVICE"]
    quota_service: QuotaService = current_app.config["QUOTA_SERVICE"]
    ref = current_app.config["REFERENCE_SERVICE"]
    enforce_quota = _quota_enforced()

    try:
        if enforce_quota:
            policy = quota_service.get_policy(auth_user)
            req_model = payload.get("model_name")
            req_overlays = payload.get("additional_models")
            if auth_user is None:
                if req_model is not None and req_model != policy.allowed_models[0]:
                    raise QuotaExceededError(
                        "Guest Explorer only supports the default LightGBM model. Sign in free for all 7 models.",
                        status_code=403,
                        error_code="tier_restricted",
                    )
                if isinstance(req_overlays, list) and len(req_overlays) > 0:
                    raise QuotaExceededError(
                        "Multi-model comparison overlays require a free Researcher account.",
                        status_code=403,
                        error_code="tier_restricted",
                    )

            # Validate inputs before consuming user/guest daily quota
            cleaned_f, _ = service.validate_formulation(payload.get("formulation"))
            service.validate_time_points(payload.get("time_points"))
            if policy.presets_only and not ref.is_known_preset_formulation(cleaned_f):
                raise QuotaExceededError(
                    "Guest Explorer only supports predefined sample presets. Sign in free to predict custom formulations.",
                    status_code=403,
                    error_code="tier_restricted",
                )

            guest_id = None
            guest_token = None
            if auth_user is None:
                guest_id, guest_token = quota_service.resolve_or_create_guest_id(_extract_guest_token())

            used, remaining = quota_service.check_and_consume(
                action="prediction",
                limit=policy.daily_predictions,
                auth_user=auth_user,
                guest_id=guest_id,
                client_ip=_client_ip(),
            )
            result = service.predict(
                formulation=payload.get("formulation"),
                time_points=payload.get("time_points"),
                model_name=payload.get("model_name"),
                additional_models=payload.get("additional_models"),
            )
            result["access"] = {
                "tier": policy.tier,
                "daily_prediction_limit": policy.daily_predictions,
                "daily_predictions_used": used,
                "daily_predictions_remaining": remaining,
            }
            if guest_token:
                result["access"]["guest_token"] = guest_token
            resp = jsonify(result)
            if guest_token:
                resp.set_cookie(
                    "polydrug_guest_sid",
                    guest_token,
                    httponly=True,
                    samesite="Lax",
                    max_age=86400,
                )
            return resp

        result = service.predict(
            formulation=payload.get("formulation"),
            time_points=payload.get("time_points"),
            model_name=payload.get("model_name"),
            additional_models=payload.get("additional_models"),
        )
        return jsonify(result)
    except QuotaExceededError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code
    except ValidationError as exc:
        return jsonify({"error": "validation_error", "message": str(exc)}), 400
    except ModelNotFoundError as exc:
        return jsonify({"error": "model_not_found", "message": _exc_message(exc)}), 404
    except Exception as exc:  # pragma: no cover - defensive inference guard
        return jsonify({"error": "inference_error", "message": str(exc)}), 500


@api_bp.post("/compare")
def compare():
    """Compare release curves across multiple formulations."""
    try:
        auth_user = _optional_auth()
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401

    payload, err_resp = _parse_json_object()
    if err_resp is not None:
        return err_resp

    service = current_app.config["PREDICTION_SERVICE"]
    quota_service: QuotaService = current_app.config["QUOTA_SERVICE"]
    enforce_quota = _quota_enforced()

    try:
        if enforce_quota:
            policy = quota_service.get_policy(auth_user)
            if not policy.can_compare:
                raise QuotaExceededError(
                    "Formulation comparison requires a free Researcher account.",
                    status_code=403,
                    error_code="tier_restricted",
                )
            result = service.compare(
                formulations=payload.get("formulations"),
                time_points=payload.get("time_points"),
                model_name=payload.get("model_name"),
            )
            used, remaining = quota_service.check_and_consume(
                action="prediction",
                limit=policy.daily_predictions,
                auth_user=auth_user,
                guest_id=None,
                client_ip=_client_ip(),
            )
            result["access"] = {
                "tier": policy.tier,
                "daily_prediction_limit": policy.daily_predictions,
                "daily_predictions_used": used,
                "daily_predictions_remaining": remaining,
            }
            return jsonify(result)

        result = service.compare(
            formulations=payload.get("formulations"),
            time_points=payload.get("time_points"),
            model_name=payload.get("model_name"),
        )
        return jsonify(result)
    except QuotaExceededError as exc:
        return jsonify({"error": exc.error_code, "message": exc.message}), exc.status_code
    except ValidationError as exc:
        return jsonify({"error": "validation_error", "message": str(exc)}), 400
    except ModelNotFoundError as exc:
        return jsonify({"error": "model_not_found", "message": _exc_message(exc)}), 404
    except Exception as exc:  # pragma: no cover - defensive inference guard
        return jsonify({"error": "inference_error", "message": str(exc)}), 500


@api_bp.get("/admin/status")
def admin_status():
    """Verify admin authorization consistently across Firebase claims and Firestore role."""
    verifier = current_app.config["FIREBASE_VERIFIER"]
    try:
        auth_user = verifier.verify_header(request.headers.get("Authorization"))
    except FirebaseAuthError as exc:
        return jsonify({"error": "unauthorized", "message": str(exc)}), 401

    if not auth_user.is_admin:
        return (
            jsonify(
                {
                    "error": "forbidden",
                    "authorized": False,
                    "role": auth_user.role,
                    "message": "Administrator privileges are required.",
                }
            ),
            403,
        )

    return jsonify(
        {
            "authorized": True,
            "uid": auth_user.uid,
            "role": auth_user.role,
            "role_source": auth_user.role_source,
        }
    )
