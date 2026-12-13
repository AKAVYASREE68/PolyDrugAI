"""Read-only registry loading all 7 original Ablation C models."""

from __future__ import annotations
from dataclasses import dataclass
from pathlib import Path
from typing import Any
import warnings

import joblib
import numpy as np
import pandas as pd

from backend.config.settings import DEFAULT_MODEL_NAME, SAVED_MODELS_DIR
from backend.ml_engine.compat import register_pipeline_shim


@dataclass(frozen=True)
class ModelSpec:
    """Metadata and reported MODEL_CARD.md metrics for an original model."""

    name: str
    filename: str
    algorithm: str
    test_mae: float
    test_rmse: float
    is_default: bool
    notes: str


MODEL_SPECS: list[ModelSpec] = [
    ModelSpec(
        name="LightGBM",
        filename="LightGBM_model.pkl",
        algorithm="LightGBM Regressor (1741 trees)",
        test_mae=0.129,
        test_rmse=0.201,
        is_default=True,
        notes="Default predictor per upstream MODEL_CARD.md.",
    ),
    ModelSpec(
        name="RandomForest",
        filename="RandomForest_model.pkl",
        algorithm="Random Forest Regressor (147 trees)",
        test_mae=0.133,
        test_rmse=0.199,
        is_default=False,
        notes="Lowest reported test RMSE (0.199) among saved models.",
    ),
    ModelSpec(
        name="CatBoost",
        filename="CatBoost_model.pkl",
        algorithm="CatBoost Regressor (1862 iterations, MAE loss)",
        test_mae=0.134,
        test_rmse=0.206,
        is_default=False,
        notes="Trained with MAE loss; raw output can slightly drop below 0 or exceed 1.",
    ),
    ModelSpec(
        name="XGBoost",
        filename="XGBoost_model.pkl",
        algorithm="XGBoost Regressor",
        test_mae=0.159,
        test_rmse=0.208,
        is_default=False,
        notes="Gradient boosted trees; predictions naturally stay within (0, 1) on audit data.",
    ),
    ModelSpec(
        name="DecisionTree",
        filename="DecisionTree_model.pkl",
        algorithm="Decision Tree Regressor (max_depth=39)",
        test_mae=0.161,
        test_rmse=0.248,
        is_default=False,
        notes="Single CART tree baseline; step-wise predictions.",
    ),
    ModelSpec(
        name="NeuralNetwork",
        filename="NeuralNetwork_model.pkl",
        algorithm="StandardScaler + MLPRegressor (128, 128, 64)",
        test_mae=0.163,
        test_rmse=0.233,
        is_default=False,
        notes="Can extrapolate outside [0, 1] at long time points (>100 days).",
    ),
    ModelSpec(
        name="LogisticRegression_TTR",
        filename="LogisticRegression_TTR_model.pkl",
        algorithm="TransformedTargetRegressor(LinearRegression, logit/inv_logit)",
        test_mae=0.271,
        test_rmse=0.328,
        is_default=False,
        notes="Linear model in logit space; loaded via pipeline.core.models shim.",
    ),
]


class ModelRegistry:
    """Loads and caches the 7 original models read-only."""

    def __init__(self, models_dir: Path = SAVED_MODELS_DIR) -> None:
        register_pipeline_shim()
        self.models_dir = models_dir
        self._models: dict[str, Any] = {}
        self._specs: dict[str, ModelSpec] = {spec.name: spec for spec in MODEL_SPECS}
        self._load_all()

    def _load_all(self) -> None:
        for spec in MODEL_SPECS:
            model_path = self.models_dir / spec.filename
            if not model_path.exists():
                raise FileNotFoundError(f"Missing original model file: {model_path}")
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                self._models[spec.name] = joblib.load(model_path)

    def list_models(self) -> list[dict[str, Any]]:
        """Return metadata for all loaded models."""
        return [
            {
                "name": spec.name,
                "filename": spec.filename,
                "algorithm": spec.algorithm,
                "test_mae": spec.test_mae,
                "test_rmse": spec.test_rmse,
                "is_default": spec.is_default,
                "notes": spec.notes,
                "loaded": spec.name in self._models,
            }
            for spec in MODEL_SPECS
        ]

    def has_model(self, model_name: Any) -> bool:
        """Check whether a string model name exists in the registry."""
        return isinstance(model_name, str) and model_name in self._models

    def get_spec(self, model_name: str) -> ModelSpec:
        """Return ModelSpec for a valid model name."""
        if model_name not in self._specs:
            raise KeyError(f"Unknown model: {model_name}")
        return self._specs[model_name]

    def predict(self, model_name: str, features_df: pd.DataFrame) -> np.ndarray:
        """Run inference on a 212-feature DataFrame."""
        if model_name not in self._models:
            raise KeyError(f"Unknown model: {model_name}")
        model = self._models[model_name]
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            preds = model.predict(features_df)
        return np.asarray(preds, dtype=float)

    @property
    def default_model_name(self) -> str:
        return DEFAULT_MODEL_NAME
