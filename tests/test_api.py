"""REST API contract, reference catalog, and validation tests for PolyDrug AI backend."""

from __future__ import annotations
import sys
from pathlib import Path

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app


@pytest.fixture(scope="module")
def client():
    app = create_app()
    app.config["TESTING"] = True
    return app.test_client()


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["status"] == "ok"
    assert data["models_loaded"] == 7
    assert data["total_models"] == 7
    assert data["default_model"] == "LightGBM"


def test_models_endpoint_reports_model_card_metrics(client):
    resp = client.get("/api/models")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["default_model"] == "LightGBM"
    names = {m["name"]: m for m in data["models"]}
    assert set(names.keys()) == {
        "LightGBM",
        "RandomForest",
        "CatBoost",
        "XGBoost",
        "DecisionTree",
        "NeuralNetwork",
        "LogisticRegression_TTR",
    }
    assert names["LightGBM"]["test_mae"] == 0.129
    assert names["RandomForest"]["test_rmse"] == 0.199


def test_reference_datasets_and_formulation_lookup(client):
    resp = client.get("/api/reference/datasets")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["summary"]["total_rows"] == 5265
    assert data["summary"]["ablation_c_rows_gt_1d"] == 4410
    assert data["summary"]["unique_formulations"] == 347
    assert data["summary"]["unique_drugs"] == 94
    assert [p["preset_name"] for p in data["presets"]] == ["Slow", "Medium", "Fast"]
    for preset in data["presets"]:
        assert all(t > 1.0 for t in preset["suggested_time_points"])
    assert len(data["drugs"]) == 94
    assert len(data["polymers"]) > 0

    f_resp = client.get("/api/reference/formulations/264")
    assert f_resp.status_code == 200
    f_data = f_resp.get_json()
    assert f_data["formulation_index"] == 264
    assert len(f_data["experimental_points_gt1d"]) > 0

    missing_resp = client.get("/api/reference/formulations/999999")
    assert missing_resp.status_code == 404


def test_predict_and_overlay_models(client):
    presets = client.get("/api/reference/datasets").get_json()["presets"]
    med = presets[1]["formulation"]
    resp = client.post(
        "/api/predict",
        json={
            "model_name": "LightGBM",
            "additional_models": ["RandomForest", "CatBoost"],
            "formulation": med,
            "time_points": [2.0, 5.0, 10.0, 15.0],
        },
    )
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["model_info"]["name"] == "LightGBM"
    assert len(data["predictions"]) == 4
    assert set(data["overlay_models"].keys()) == {"RandomForest", "CatBoost"}
    assert data["domain_applicability"]["shap_supported"] is False
    assert data["domain_applicability"]["uncertainty_estimation_supported"] is False


def test_compare_endpoint(client):
    presets = client.get("/api/reference/datasets").get_json()["presets"]
    resp = client.post(
        "/api/compare",
        json={
            "model_name": "LightGBM",
            "time_points": [2.0, 7.0, 14.0, 28.0],
            "formulations": [
                {"label": p["preset_name"], "formulation": p["formulation"]}
                for p in presets
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.get_json()
    assert len(data["comparisons"]) == 3
    assert [c["label"] for c in data["comparisons"]] == ["Slow", "Medium", "Fast"]


def test_validation_and_error_handling(client):
    presets = client.get("/api/reference/datasets").get_json()["presets"]
    valid_f = dict(presets[0]["formulation"])

    # Time <= 1.0 day rejected
    r_time = client.post("/api/predict", json={"formulation": valid_f, "time_points": [0.5, 5.0]})
    assert r_time.status_code == 400
    assert "Time > 1.0" in r_time.get_json()["message"]

    # Unknown model returns 404
    r_model = client.post(
        "/api/predict",
        json={"model_name": "FakeModel", "formulation": valid_f, "time_points": [2.0]},
    )
    assert r_model.status_code == 404

    # Missing required field returns 400
    incomplete = dict(valid_f)
    del incomplete["Drug_MW"]
    r_missing = client.post("/api/predict", json={"formulation": incomplete, "time_points": [2.0]})
    assert r_missing.status_code == 400

    # Invalid encapsulation efficiency > 100 returns 400
    bad_ee = dict(valid_f)
    bad_ee["Drug_Encapsulation_Efficiency"] = 125.0
    r_ee = client.post("/api/predict", json={"formulation": bad_ee, "time_points": [2.0]})
    assert r_ee.status_code == 400

    # Non-JSON request returns 400 with informative Content-Type error
    r_nonjson = client.post("/api/predict", data="not json", content_type="text/plain")
    assert r_nonjson.status_code == 400
    assert "application/json" in r_nonjson.get_json()["message"]

    # Raw NaN/Infinity JSON tokens rejected with 400
    r_nan = client.post(
        "/api/predict",
        data='{"model_name": "LightGBM", "formulation": {"Drug_MW": NaN}, "time_points": [2.0]}',
        content_type="application/json",
    )
    assert r_nan.status_code == 400
    assert "NaN" in r_nan.get_json()["message"]

    # Valid zero values are preserved cleanly on manually entered formulations
    zero_valid = dict(valid_f)
    zero_valid["Drug_TPSA"] = 0.0
    zero_valid["Number_of_Heteroatoms"] = 0
    zero_valid["Surfactant_Percent"] = 0.0
    zero_valid["Initial_Drug_to_Polymer_Ratio"] = 0.0
    r_zero = client.post(
        "/api/predict",
        json={"model_name": "LightGBM", "formulation": zero_valid, "time_points": [2.0, 7.0]},
    )
    assert r_zero.status_code == 200
    assert len(r_zero.get_json()["predictions"]) == 2
