"""Parity and model-integrity tests comparing Flask API outputs to direct model inference."""

from __future__ import annotations
import json
import sys
from pathlib import Path
import warnings

import joblib
import numpy as np
import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app
from backend.config.settings import SAVED_MODELS_DIR, SELECTED_FEATURES_PATH
from backend.ml_engine.compat import register_pipeline_shim
from backend.ml_engine.feature_builder import AblationCFeatureBuilder
from backend.ml_engine.model_registry import MODEL_SPECS


@pytest.fixture(scope="module")
def app_client():
    app = create_app()
    app.config["TESTING"] = True
    return app.test_client()


@pytest.fixture(scope="module")
def sample_preset(app_client):
    resp = app_client.get("/api/reference/datasets")
    assert resp.status_code == 200
    presets = resp.get_json()["presets"]
    return presets[0]  # Slow preset (Formulation 264)


def test_feature_builder_exact_schema(sample_preset):
    builder = AblationCFeatureBuilder()
    with open(SELECTED_FEATURES_PATH, "r", encoding="utf-8") as handle:
        expected_cols = json.load(handle)["selected_features_global"]
    assert len(expected_cols) == 212

    X_df = builder.build_matrix(sample_preset["formulation"], [2.0, 7.0, 14.0, 30.0])
    assert list(X_df.columns) == expected_cols
    assert X_df.shape == (4, 212)
    assert np.all(np.isfinite(X_df.to_numpy()))


@pytest.mark.parametrize("spec", MODEL_SPECS, ids=[s.name for s in MODEL_SPECS])
def test_api_matches_direct_original_model_prediction(app_client, sample_preset, spec):
    """Verify customized Flask API output agrees with direct original model inference."""
    register_pipeline_shim()
    builder = AblationCFeatureBuilder()
    times = [2.0, 7.0, 14.0, 28.0, 60.0]

    X_df = builder.build_matrix(sample_preset["formulation"], times)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        raw_model = joblib.load(SAVED_MODELS_DIR / spec.filename)
        direct_preds = np.asarray(raw_model.predict(X_df), dtype=float)

    resp = app_client.post(
        "/api/predict",
        json={
            "model_name": spec.name,
            "formulation": sample_preset["formulation"],
            "time_points": times,
        },
    )
    assert resp.status_code == 200
    body = resp.get_json()
    api_raw = np.array([pt["release_fraction_raw"] for pt in body["predictions"]], dtype=float)

    np.testing.assert_allclose(api_raw, direct_preds, rtol=1e-6, atol=1e-6)
