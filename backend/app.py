"""Flask application factory and CLI runner for PolyDrug AI backend."""

from __future__ import annotations
import logging
import sys
from pathlib import Path

from flask import Flask, g, jsonify, request
from flask_cors import CORS

# Ensure PolyDrugAI root is on sys.path when executed directly
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

# Load backend/.env and settings BEFORE importing blueprints/services
from backend.config.settings import (
    ALLOWED_ORIGINS,
    API_HOST,
    API_PORT,
    FIREBASE_PROJECT_ID,
    MAX_JSON_REQUEST_BYTES,
    MAX_REQUEST_CONTENT_BYTES,
    RATE_LIMIT_PREDICT_MAX,
    RATE_LIMIT_READ_MAX,
    RATE_LIMIT_REPORTS_MAX,
    RATE_LIMIT_WINDOW_SECONDS,
    SAVED_MODELS_DIR,
    load_backend_env,
)
from backend.api.report_routes import reports_bp
from backend.api.routes import api_bp

logger = logging.getLogger(__name__)
from backend.ml_engine.feature_builder import AblationCFeatureBuilder
from backend.ml_engine.model_registry import ModelRegistry
from backend.services.firebase_auth_service import FirebaseTokenVerifier
from backend.services.prediction_service import PredictionService
from backend.services.quota_service import QuotaService
from backend.services.rate_limiter import SlidingWindowRateLimiter
from backend.services.reference_service import ReferenceService
from backend.services.supabase_storage_service import SupabaseStorageService


def _get_client_ip() -> str:
    forwarded = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
    return forwarded or request.remote_addr or "unknown"


def create_app(
    firebase_verifier: FirebaseTokenVerifier | None = None,
    supabase_storage: SupabaseStorageService | None = None,
    rate_limiter: SlidingWindowRateLimiter | None = None,
    quota_service: QuotaService | None = None,
) -> Flask:
    """Create and wire the Flask application with ML registry, auth verifier, storage, and limits."""
    load_backend_env()
    if not SAVED_MODELS_DIR.exists():
        raise RuntimeError(
            f"Original ML models directory not found at '{SAVED_MODELS_DIR}'. "
            "Ensure 'original_source/' is included in the deployment root."
        )

    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = MAX_REQUEST_CONTENT_BYTES
    app.config["MAX_JSON_REQUEST_BYTES"] = MAX_JSON_REQUEST_BYTES
    app.config["RATE_LIMIT_WINDOW_SECONDS"] = RATE_LIMIT_WINDOW_SECONDS
    app.config["RATE_LIMIT_PREDICT_MAX"] = RATE_LIMIT_PREDICT_MAX
    app.config["RATE_LIMIT_REPORTS_MAX"] = RATE_LIMIT_REPORTS_MAX
    app.config["RATE_LIMIT_READ_MAX"] = RATE_LIMIT_READ_MAX

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": ALLOWED_ORIGINS,
                "allow_headers": ["Content-Type", "Authorization", "X-Guest-Token"],
                "expose_headers": ["X-RateLimit-Limit", "X-RateLimit-Remaining", "Retry-After"],
                "methods": ["GET", "POST", "DELETE", "OPTIONS"],
            }
        },
        supports_credentials=ALLOWED_ORIGINS != "*",
    )

    registry = ModelRegistry()
    feature_builder = AblationCFeatureBuilder()
    reference_service = ReferenceService()
    prediction_service = PredictionService(
        registry=registry,
        feature_builder=feature_builder,
        reference_service=reference_service,
    )
    limiter = rate_limiter or SlidingWindowRateLimiter()
    quotas = quota_service or QuotaService()

    app.config["MODEL_REGISTRY"] = registry
    app.config["FEATURE_BUILDER"] = feature_builder
    app.config["REFERENCE_SERVICE"] = reference_service
    app.config["PREDICTION_SERVICE"] = prediction_service
    app.config["FIREBASE_VERIFIER"] = firebase_verifier or FirebaseTokenVerifier(
        project_id=FIREBASE_PROJECT_ID
    )
    storage_service = supabase_storage or SupabaseStorageService()
    app.config["SUPABASE_STORAGE"] = storage_service
    diag = storage_service.diagnostics()
    logger.info(
        "Supabase Storage config — SUPABASE_URL configured: %s | SUPABASE_SECRET_KEY configured: %s | SUPABASE_BUCKET configured: %s",
        diag["SUPABASE_URL_configured"],
        diag["SUPABASE_SECRET_KEY_configured"],
        diag["SUPABASE_BUCKET_configured"],
    )
    app.config["RATE_LIMITER"] = limiter
    app.config["QUOTA_SERVICE"] = quotas

    @app.errorhandler(413)
    def handle_payload_too_large(_exc):
        return (
            jsonify(
                {
                    "error": "payload_too_large",
                    "message": "Request payload exceeds the maximum allowed size limit.",
                }
            ),
            413,
        )

    @app.before_request
    def enforce_security_guards():
        if request.method == "OPTIONS":
            return None

        path = request.path or ""
        if not path.startswith("/api/"):
            return None

        # 1. Strict JSON payload cap for inference/comparison endpoints
        if path in ("/api/predict", "/api/compare"):
            max_json = int(app.config.get("MAX_JSON_REQUEST_BYTES", MAX_JSON_REQUEST_BYTES))
            if request.content_length is not None and request.content_length > max_json:
                return (
                    jsonify(
                        {
                            "error": "payload_too_large",
                            "message": f"JSON request exceeds the {max_json // 1024} KB limit.",
                        }
                    ),
                    413,
                )
            if request.method == "POST":
                raw_body = request.get_data(cache=True)
                if len(raw_body) > max_json:
                    return (
                        jsonify(
                            {
                                "error": "payload_too_large",
                                "message": f"JSON request exceeds the {max_json // 1024} KB limit.",
                            }
                        ),
                        413,
                    )

        # 2. Sliding-window rate limiting (active in production or when explicitly enabled in tests)
        ratelimit_enabled = app.config.get("RATELIMIT_ENABLED", not app.config.get("TESTING", False))
        if not ratelimit_enabled:
            return None

        if path in ("/api/predict", "/api/compare"):
            scope = "predict"
            limit = int(app.config.get("RATE_LIMIT_PREDICT_MAX", RATE_LIMIT_PREDICT_MAX))
        elif path.startswith("/api/reports") or path.startswith("/api/admin"):
            scope = "reports"
            limit = int(app.config.get("RATE_LIMIT_REPORTS_MAX", RATE_LIMIT_REPORTS_MAX))
        else:
            scope = "read"
            limit = int(app.config.get("RATE_LIMIT_READ_MAX", RATE_LIMIT_READ_MAX))

        window = int(app.config.get("RATE_LIMIT_WINDOW_SECONDS", RATE_LIMIT_WINDOW_SECONDS))
        decision = app.config["RATE_LIMITER"].check(
            scope=scope,
            client_key=_get_client_ip(),
            limit=limit,
            window_seconds=window,
        )
        g.rate_limit_decision = decision
        if not decision.allowed:
            resp = jsonify(
                {
                    "error": "rate_limit_exceeded",
                    "message": f"Too many requests for '{scope}'. Retry in {decision.retry_after_seconds}s.",
                    "retry_after_seconds": decision.retry_after_seconds,
                }
            )
            resp.status_code = 429
            resp.headers["Retry-After"] = str(decision.retry_after_seconds)
            resp.headers["X-RateLimit-Limit"] = str(decision.limit)
            resp.headers["X-RateLimit-Remaining"] = "0"
            return resp
        return None

    @app.after_request
    def attach_rate_limit_headers(response):
        decision = getattr(g, "rate_limit_decision", None)
        if decision is not None and decision.allowed:
            response.headers.setdefault("X-RateLimit-Limit", str(decision.limit))
            response.headers.setdefault("X-RateLimit-Remaining", str(decision.remaining))
        return response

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
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    application = create_app()
    application.run(host=API_HOST, port=API_PORT, debug=False)
