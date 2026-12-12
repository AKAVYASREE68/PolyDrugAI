"""Flask application factory and CLI runner for PolyDrug AI backend."""

from __future__ import annotations
import sys
from pathlib import Path

from flask import Flask, jsonify
from flask_cors import CORS

# Ensure PolyDrugAI root is on sys.path when executed directly
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.api.report_routes import reports_bp
from backend.api.routes import api_bp
from backend.config.settings import (
    ALLOWED_ORIGINS,
    API_HOST,
    API_PORT,
    FIREBASE_PROJECT_ID,
    SAVED_MODELS_DIR,
)
from backend.ml_engine.feature_builder import AblationCFeatureBuilder
from backend.ml_engine.model_registry import ModelRegistry
from backend.services.firebase_auth_service import FirebaseTokenVerifier
from backend.services.prediction_service import PredictionService
from backend.services.reference_service import ReferenceService
from backend.services.supabase_storage_service import SupabaseStorageService


def create_app(
    firebase_verifier: FirebaseTokenVerifier | None = None,
    supabase_storage: SupabaseStorageService | None = None,
) -> Flask:
    """Create and wire the Flask application with ML registry, auth verifier, and storage."""
    if not SAVED_MODELS_DIR.exists():
        raise RuntimeError(
            f"Original ML models directory not found at '{SAVED_MODELS_DIR}'. "
            "Ensure 'original_source/' is included in the deployment root."
        )

    app = Flask(__name__)
    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": ALLOWED_ORIGINS,
                "allow_headers": ["Content-Type", "Authorization"],
                "methods": ["GET", "POST", "DELETE", "OPTIONS"],
            }
        },
    )

    registry = ModelRegistry()
    feature_builder = AblationCFeatureBuilder()
    reference_service = ReferenceService()
    prediction_service = PredictionService(
        registry=registry,
        feature_builder=feature_builder,
        reference_service=reference_service,
    )

    app.config["MODEL_REGISTRY"] = registry
    app.config["FEATURE_BUILDER"] = feature_builder
    app.config["REFERENCE_SERVICE"] = reference_service
    app.config["PREDICTION_SERVICE"] = prediction_service
    app.config["FIREBASE_VERIFIER"] = firebase_verifier or FirebaseTokenVerifier(
        project_id=FIREBASE_PROJECT_ID
    )
    app.config["SUPABASE_STORAGE"] = supabase_storage or SupabaseStorageService()

    app.register_blueprint(api_bp)
    app.register_blueprint(reports_bp)

    @app.get("/")
    def root():
        return jsonify(
            {
                "name": "PolyDrug AI Backend API",
                "health_endpoint": "/api/health",
                "models_endpoint": "/api/models",
                "reports_endpoint": "/api/reports",
            }
        )

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(host=API_HOST, port=API_PORT, debug=False)
