"""HTTP endpoints for PolyDrug AI prediction, comparison, and reference catalog."""

from __future__ import annotations
from flask import Blueprint, current_app, jsonify, request

from backend.services.prediction_service import ModelNotFoundError, ValidationError

api_bp = Blueprint("api", __name__, url_prefix="/api")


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
    return jsonify(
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


@api_bp.get("/reference/datasets")
def get_reference_datasets():
    """Return dataset stats, observed feature bounds, drugs, polymers, and presets."""
    ref = current_app.config["REFERENCE_SERVICE"]
    return jsonify(
        {
            "summary": ref.get_summary(),
            "bounds": ref.get_bounds(),
            "presets": ref.get_presets(),
            "drugs": ref.list_drugs(),
            "polymers": ref.list_polymers(),
        }
    )


@api_bp.get("/reference/formulations/<int:formulation_id>")
def get_reference_formulation(formulation_id: int):
    """Return descriptors and experimental release points for a dataset formulation."""
    ref = current_app.config["REFERENCE_SERVICE"]
    try:
        data = ref.get_formulation(formulation_id)
        return jsonify(data)
    except KeyError as exc:
        return jsonify({"error": "not_found", "message": str(exc)}), 404


@api_bp.post("/predict")
def predict():
    """Predict cumulative drug release for a PLGA formulation across time points."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return (
            jsonify(
                {
                    "error": "validation_error",
                    "message": "Request body must be valid JSON.",
                }
            ),
            400,
        )

    service = current_app.config["PREDICTION_SERVICE"]
    try:
        result = service.predict(
            formulation=payload.get("formulation"),
            time_points=payload.get("time_points"),
            model_name=payload.get("model_name"),
            additional_models=payload.get("additional_models"),
        )
        return jsonify(result)
    except ValidationError as exc:
        return jsonify({"error": "validation_error", "message": str(exc)}), 400
    except ModelNotFoundError as exc:
        return jsonify({"error": "model_not_found", "message": str(exc)}), 404
    except Exception as exc:  # pragma: no cover - defensive inference guard
        return jsonify({"error": "inference_error", "message": str(exc)}), 500


@api_bp.post("/compare")
def compare():
    """Compare release curves across multiple formulations."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return (
            jsonify(
                {
                    "error": "validation_error",
                    "message": "Request body must be valid JSON.",
                }
            ),
            400,
        )

    service = current_app.config["PREDICTION_SERVICE"]
    try:
        result = service.compare(
            formulations=payload.get("formulations"),
            time_points=payload.get("time_points"),
            model_name=payload.get("model_name"),
        )
        return jsonify(result)
    except ValidationError as exc:
        return jsonify({"error": "validation_error", "message": str(exc)}), 400
    except ModelNotFoundError as exc:
        return jsonify({"error": "model_not_found", "message": str(exc)}), 404
    except Exception as exc:  # pragma: no cover - defensive inference guard
        return jsonify({"error": "inference_error", "message": str(exc)}), 500
