"""Regression tests for scientific correctness fixes and server-side access quotas."""

from __future__ import annotations
import io
import sys
from pathlib import Path

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app
from backend.services.firebase_auth_service import FirebaseTokenVerifier
from backend.services.quota_service import QuotaService
from backend.services.supabase_storage_service import SupabaseStorageService
from tests.test_security_sprint1 import StreamingChunkSupabaseSession
from tests.test_supabase_reports import VALID_PDF_BYTES


def _build_quota_app():
    session = StreamingChunkSupabaseSession()
    storage = SupabaseStorageService(
        supabase_url="https://oiswayqphopjvybxfhry.supabase.co",
        secret_key="test-server-secret-only",
        bucket="polydrug-reports",
        timeout_seconds=5.0,
        http_session=session,
    )

    def verify_fn(token: str, _req, audience: str):
        if token == "token-free":
            return {"uid": "uid_free_1", "email": "free@lab.org"}
        if token == "token-pro":
            return {"uid": "uid_pro_1", "email": "pro@lab.org", "tier": "pro"}
        raise ValueError("Bad token")

    verifier = FirebaseTokenVerifier(
        project_id="polydrugai",
        verify_fn=verify_fn,
        role_lookup_fn=lambda _u, _t: ("researcher", "free"),
    )
    quotas = QuotaService(
        guest_secret="test-guest-hmac-secret",
        guest_daily_predictions=2,
        free_daily_predictions=3,
        free_daily_pdf_uploads=2,
        pro_daily_predictions=10,
        pro_daily_pdf_uploads=5,
    )
    app = create_app(firebase_verifier=verifier, supabase_storage=storage, quota_service=quotas)
    app.config["TESTING"] = True
    app.config["QUOTA_ENFORCEMENT_ENABLED"] = True
    return app


def test_plga_ratio_labels_and_clean_error_messages():
    app = create_app()
    app.config["TESTING"] = True
    c = app.test_client()

    ref = c.get("/api/reference/datasets")
    assert ref.status_code == 200
    assert "max-age=300" in ref.headers.get("Cache-Control", "")
    polymers = ref.get_json()["polymers"]
    la3_labels = [p["label"] for p in polymers if abs(p["LA_GA"] - 3.0) < 1e-6]
    assert la3_labels, "Expected LA_GA=3.0 polymers in standardized_df.pkl"
    assert all("75:25" in lbl and "150:50" not in lbl for lbl in la3_labels)

    # Error messages no longer wrap strings in extra single quotes
    missing = c.get("/api/reference/formulations/999999")
    assert missing.status_code == 404
    assert not missing.get_json()["message"].startswith("'")

    bad_model = c.post("/api/predict", json={"model_name": "UnknownXYZ", "formulation": {}, "time_points": [2.0]})
    assert bad_model.status_code == 404
    assert not bad_model.get_json()["message"].startswith("'")


def test_scientific_input_validation_and_overlay_warnings():
    app = create_app()
    app.config["TESTING"] = True
    c = app.test_client()

    preset_slow = c.get("/api/reference/datasets").get_json()["presets"][0]["formulation"]

    # 1. Non-string / empty model_name triggers 400 validation_error (not 500 TypeError)
    r_list = c.post("/api/predict", json={"model_name": ["LightGBM"], "formulation": preset_slow, "time_points": [2.0]})
    assert r_list.status_code == 400
    r_empty = c.post("/api/predict", json={"model_name": "", "formulation": preset_slow, "time_points": [2.0]})
    assert r_empty.status_code == 400
    r_bad_overlay = c.post(
        "/api/predict",
        json={"model_name": "LightGBM", "additional_models": [{"bad": 1}], "formulation": preset_slow, "time_points": [2.0]},
    )
    assert r_bad_overlay.status_code == 400

    # 2. Optional Formulation_Index NaN / bool and t_first / t_max validation
    f_nan_idx = dict(preset_slow, Formulation_Index=float("nan"))
    r_nan = c.post("/api/predict", json={"model_name": "NeuralNetwork", "formulation": f_nan_idx, "time_points": [2.0]})
    assert r_nan.status_code == 400

    f_bad_tfirst = dict(preset_slow, t_first=-1.0)
    r_tf = c.post("/api/predict", json={"model_name": "LightGBM", "formulation": f_bad_tfirst, "time_points": [2.0]})
    assert r_tf.status_code == 400

    # Valid t_first changes Time_since_first_rel instead of being silently dropped
    f_tf_default = dict(preset_slow, t_first=0.408876)
    f_tf_custom = dict(preset_slow, t_first=1.5)
    p1 = c.post("/api/predict", json={"model_name": "LightGBM", "formulation": f_tf_default, "time_points": [5.0]}).get_json()
    p2 = c.post("/api/predict", json={"model_name": "LightGBM", "formulation": f_tf_custom, "time_points": [5.0]}).get_json()
    assert p1["predictions"][0]["release_fraction_raw"] != p2["predictions"][0]["release_fraction_raw"]

    # 3. Physical bounds on KP_n, KP_r2, Weibull_beta, Surfactant_Percent
    assert c.post("/api/predict", json={"formulation": dict(preset_slow, KP_n=-0.5), "time_points": [2.0]}).status_code == 400
    assert c.post("/api/predict", json={"formulation": dict(preset_slow, Weibull_beta=0.0), "time_points": [2.0]}).status_code == 400
    assert c.post("/api/predict", json={"formulation": dict(preset_slow, KP_r2=1.5), "time_points": [2.0]}).status_code == 400
    assert c.post("/api/predict", json={"formulation": dict(preset_slow, Surfactant_Percent=120.0), "time_points": [2.0]}).status_code == 400

    # 4. Overlay models (e.g. NeuralNetwork OOD > 1.0 & LogisticRegression_TTR non-monotonicity) emit warnings
    f_ood = dict(preset_slow, LA_GA=10.0)
    r_ood = c.post(
        "/api/predict",
        json={
            "model_name": "XGBoost",
            "additional_models": ["NeuralNetwork", "LogisticRegression_TTR"],
            "formulation": f_ood,
            "time_points": [2.0, 20.0, 150.0],
        },
    )
    assert r_ood.status_code == 200
    warnings = r_ood.get_json()["warnings"]
    assert any("NeuralNetwork" in w and "[0.0, 1.0]" in w for w in warnings)
    assert any("LogisticRegression_TTR" in w and "non-monotonic" in w for w in warnings)


def test_guest_explorer_and_researcher_pro_server_quotas():
    app = _build_quota_app()
    c = app.test_client()

    presets = c.get("/api/reference/datasets").get_json()["presets"]
    preset_med = presets[1]["formulation"]
    custom_form = dict(preset_med, Drug_MW=412.5)

    # 1. Guest quota endpoint issues signed token and reports Guest Explorer restrictions
    q_guest = c.get("/api/access/quota", headers={"X-Forwarded-For": "198.51.100.10"})
    assert q_guest.status_code == 200
    q_json = q_guest.get_json()
    assert q_json["tier"] == "guest"
    assert q_json["daily_prediction_limit"] == 2
    assert q_json["daily_predictions_remaining"] == 2
    assert q_json["allowed_models"] == ["LightGBM"]
    assert q_json["presets_only"] is True
    guest_token = q_json["guest_token"]

    # Invalid Time <= 1.0 does not burn guest quota
    r_bad_time = c.post(
        "/api/predict",
        headers={"X-Forwarded-For": "198.51.100.10", "X-Guest-Token": guest_token},
        json={"model_name": "LightGBM", "formulation": preset_med, "time_points": [0.5]},
    )
    assert r_bad_time.status_code == 400

    # Guest cannot pick non-default model, custom formulation, or compare endpoint
    assert (
        c.post(
            "/api/predict",
            headers={"X-Forwarded-For": "198.51.100.10", "X-Guest-Token": guest_token},
            json={"model_name": "CatBoost", "formulation": preset_med, "time_points": [2.0]},
        ).status_code
        == 403
    )
    assert (
        c.post(
            "/api/predict",
            headers={"X-Forwarded-For": "198.51.100.10", "X-Guest-Token": guest_token},
            json={"model_name": "LightGBM", "formulation": custom_form, "time_points": [2.0]},
        ).status_code
        == 403
    )
    assert (
        c.post(
            "/api/compare",
            headers={"X-Forwarded-For": "198.51.100.10", "X-Guest-Token": guest_token},
            json={"formulations": [{"label": "Med", "formulation": preset_med}], "time_points": [2.0]},
        ).status_code
        == 403
    )

    # Guest allowed 2 preset LightGBM runs; 3rd fails 429 even if guest drops X-Guest-Token
    g1 = c.post(
        "/api/predict",
        headers={"X-Forwarded-For": "198.51.100.10", "X-Guest-Token": guest_token},
        json={"model_name": "LightGBM", "formulation": preset_med, "time_points": [2.0, 7.0]},
    )
    assert g1.status_code == 200
    assert g1.get_json()["access"]["daily_predictions_remaining"] == 1

    g2 = c.post(
        "/api/predict",
        headers={"X-Forwarded-For": "198.51.100.10", "X-Guest-Token": guest_token},
        json={"model_name": "LightGBM", "formulation": preset_med, "time_points": [2.0, 14.0]},
    )
    assert g2.status_code == 200
    assert g2.get_json()["access"]["daily_predictions_remaining"] == 0

    # Stripping X-Guest-Token / localStorage does not bypass server-side IP quota
    g3 = c.post(
        "/api/predict",
        headers={"X-Forwarded-For": "198.51.100.10"},
        json={"model_name": "LightGBM", "formulation": preset_med, "time_points": [2.0]},
    )
    assert g3.status_code == 429
    assert g3.get_json()["error"] == "quota_exceeded"

    # 2. Free Researcher can run custom formulations, all 7 models, and compare
    free_headers = {"Authorization": "Bearer token-free", "X-Forwarded-For": "198.51.100.10"}
    assert c.get("/api/access/quota", headers=free_headers).get_json()["tier"] == "free"
    f1 = c.post(
        "/api/predict",
        headers=free_headers,
        json={"model_name": "NeuralNetwork", "formulation": custom_form, "time_points": [2.0, 7.0]},
    )
    assert f1.status_code == 200
    assert f1.get_json()["access"]["daily_predictions_remaining"] == 2

    # Free researcher PDF upload quota (2/day in test config)
    for idx in range(2):
        up = c.post(
            "/api/reports/upload",
            headers=free_headers,
            data={"reportId": f"rep_quota_{idx}", "file": (io.BytesIO(VALID_PDF_BYTES), "q.pdf", "application/pdf")},
            content_type="multipart/form-data",
        )
        assert up.status_code == 201
    up3 = c.post(
        "/api/reports/upload",
        headers=free_headers,
        data={"reportId": "rep_quota_over", "file": (io.BytesIO(VALID_PDF_BYTES), "q.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert up3.status_code == 429

    # 3. Research Pro tier reports higher configured limits
    pro_headers = {"Authorization": "Bearer token-pro"}
    q_pro = c.get("/api/access/quota", headers=pro_headers).get_json()
    assert q_pro["tier"] == "pro"
    assert q_pro["daily_prediction_limit"] == 10
    assert q_pro["proposed_pro_limits"]["billing_enabled"] is False
