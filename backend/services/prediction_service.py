"""Input validation, ML inference, and scientific domain warnings."""

from __future__ import annotations
import math
from typing import Any, Mapping

import numpy as np

from backend.config.settings import (
    MAX_TIME_POINTS,
    MIN_TIME_DAYS,
    REQUIRED_FORMULATION_FIELDS,
    SPLINE_UPPER_BOUND,
)
from backend.ml_engine.feature_builder import AblationCFeatureBuilder
from backend.ml_engine.model_registry import ModelRegistry
from backend.services.reference_service import ReferenceService


class ValidationError(ValueError):
    """Raised when client prediction inputs fail scientific or schema checks."""


class ModelNotFoundError(KeyError):
    """Raised when a requested model name does not exist."""


NON_NEGATIVE_FIELDS = {
    "Drug_MW",
    "Drug_TPSA",
    "Number_of_Heteroatoms",
    "Polymer_MW",
    "Initial_Drug_to_Polymer_Ratio",
    "Particle_Size",
    "Drug_Loading_Capacity",
    "Drug_Encapsulation_Efficiency",
    "Surfactant_Percent",
    "KP_k_se",
    "KP_n_se",
    "Weibull_alpha_se",
    "Weibull_beta_se",
}

STRICTLY_POSITIVE_FIELDS = {"Drug_MW", "Polymer_MW", "LA_GA", "Particle_Size", "KP_k", "Weibull_alpha"}


class PredictionService:
    """Coordinates validation, 212-feature engineering, and ML model execution."""

    def __init__(
        self,
        registry: ModelRegistry,
        feature_builder: AblationCFeatureBuilder,
        reference_service: ReferenceService,
    ) -> None:
        self.registry = registry
        self.feature_builder = feature_builder
        self.reference_service = reference_service

    def validate_formulation(self, formulation: Any) -> tuple[dict[str, float], list[str]]:
        """Validate descriptor dictionary and collect out-of-distribution warnings."""
        if not isinstance(formulation, Mapping):
            raise ValidationError("'formulation' must be a JSON object.")

        cleaned: dict[str, float] = {}
        missing = [f for f in REQUIRED_FORMULATION_FIELDS if f not in formulation or formulation[f] is None]
        if missing:
            raise ValidationError(f"Missing required formulation fields: {', '.join(missing)}")

        for field in REQUIRED_FORMULATION_FIELDS:
            raw_val = formulation[field]
            if isinstance(raw_val, bool):
                raise ValidationError(f"Field '{field}' must be numeric, not boolean.")
            try:
                val = float(raw_val)
            except (TypeError, ValueError) as exc:
                raise ValidationError(f"Field '{field}' must be a finite number.") from exc
            if not math.isfinite(val):
                raise ValidationError(f"Field '{field}' must be finite (not NaN/Inf).")
            if field in STRICTLY_POSITIVE_FIELDS and val <= 0.0:
                raise ValidationError(f"Field '{field}' must be > 0.")
            if field in NON_NEGATIVE_FIELDS and val < 0.0:
                raise ValidationError(f"Field '{field}' must be >= 0.")
            cleaned[field] = val

        if cleaned["Drug_Encapsulation_Efficiency"] > 100.0:
            raise ValidationError("Field 'Drug_Encapsulation_Efficiency' cannot exceed 100%.")
        if cleaned["Drug_Loading_Capacity"] > 1.0:
            raise ValidationError("Field 'Drug_Loading_Capacity' is a fraction and cannot exceed 1.0.")

        if "Formulation_Index" in formulation and formulation["Formulation_Index"] is not None:
            try:
                cleaned["Formulation_Index"] = float(formulation["Formulation_Index"])
            except (TypeError, ValueError) as exc:
                raise ValidationError("'Formulation_Index' must be numeric if supplied.") from exc

        warnings: list[str] = []
        bounds = self.reference_service.get_bounds()
        for field, val in cleaned.items():
            if field in bounds:
                b_min = bounds[field]["min"]
                b_max = bounds[field]["max"]
                if val < b_min or val > b_max:
                    warnings.append(
                        f"Out-of-distribution input: {field}={val:.4g} outside training range [{b_min:.4g}, {b_max:.4g}]."
                    )
        if cleaned["LA_GA"] < 1.0 or cleaned["LA_GA"] > 5.67:
            warnings.append(
                "Polymer domain notice: training dataset only covers PLGA LA:GA ratios from 1.0 (50:50) to 5.67 (85:15)."
            )
        return cleaned, warnings

    def validate_time_points(self, time_points: Any) -> tuple[list[float], list[str]]:
        """Validate time points strictly > 1.0 day per Ablation C domain."""
        if not isinstance(time_points, list) or len(time_points) == 0:
            raise ValidationError("'time_points' must be a non-empty list of numbers (days > 1.0).")
        if len(time_points) > MAX_TIME_POINTS:
            raise ValidationError(f"'time_points' cannot exceed {MAX_TIME_POINTS} entries.")

        cleaned: list[float] = []
        for item in time_points:
            if isinstance(item, bool):
                raise ValidationError("Time points must be numeric, not boolean.")
            try:
                t = float(item)
            except (TypeError, ValueError) as exc:
                raise ValidationError(f"Invalid time point '{item}'; must be a finite number.") from exc
            if not math.isfinite(t):
                raise ValidationError("Time points must be finite numbers.")
            if t <= MIN_TIME_DAYS:
                raise ValidationError(
                    f"Ablation C models only support Time > {MIN_TIME_DAYS} day (received {t})."
                )
            cleaned.append(t)

        cleaned = sorted(cleaned)
        warnings: list[str] = []
        if max(cleaned) > SPLINE_UPPER_BOUND:
            warnings.append(
                f"Requested time ({max(cleaned):.1f}d) exceeds ~{SPLINE_UPPER_BOUND:.0f}d spline upper knot; tree models may plateau and MLP may extrapolate > 1.0."
            )
        return cleaned, warnings

    def predict(
        self,
        formulation: Any,
        time_points: Any,
        model_name: str | None = None,
        additional_models: list[str] | None = None,
    ) -> dict[str, Any]:
        """Validate inputs and run prediction on primary model and optional overlay models."""
        primary_model = model_name or self.registry.default_model_name
        if not self.registry.has_model(primary_model):
            raise ModelNotFoundError(f"Unknown model '{primary_model}'.")

        overlay_models = additional_models or []
        if not isinstance(overlay_models, list):
            raise ValidationError("'additional_models' must be a list of model names.")
        for m in overlay_models:
            if not self.registry.has_model(m):
                raise ModelNotFoundError(f"Unknown overlay model '{m}'.")

        cleaned_formulation, f_warnings = self.validate_formulation(formulation)
        cleaned_times, t_warnings = self.validate_time_points(time_points)
        warnings = f_warnings + t_warnings

        X_df = self.feature_builder.build_matrix(cleaned_formulation, cleaned_times)
        raw_preds = self.registry.predict(primary_model, X_df)
        clipped_preds = np.clip(raw_preds, 0.0, 1.0)

        if np.any(raw_preds < 0.0) or np.any(raw_preds > 1.0):
            warnings.append(
                f"{primary_model} produced raw release values outside [0.0, 1.0] (min={raw_preds.min():.4f}, max={raw_preds.max():.4f}); clipped values are also provided."
            )
        if len(raw_preds) > 1 and np.any(np.diff(raw_preds) < -1e-4):
            warnings.append(
                f"{primary_model} predictions are non-monotonic across increasing time points (known behavior of unconstrained pointwise regression)."
            )

        spec = self.registry.get_spec(primary_model)
        points = [
            {
                "time_days": float(t),
                "release_fraction_raw": round(float(r), 6),
                "release_fraction_clipped": round(float(c), 6),
                "release_percent": round(float(c * 100.0), 4),
            }
            for t, r, c in zip(cleaned_times, raw_preds, clipped_preds)
        ]

        overlays: dict[str, list[dict[str, float]]] = {}
        for m in overlay_models:
            if m == primary_model:
                continue
            m_raw = self.registry.predict(m, X_df)
            m_clip = np.clip(m_raw, 0.0, 1.0)
            overlays[m] = [
                {
                    "time_days": float(t),
                    "release_fraction_raw": round(float(r), 6),
                    "release_fraction_clipped": round(float(c), 6),
                    "release_percent": round(float(c * 100.0), 4),
                }
                for t, r, c in zip(cleaned_times, m_raw, m_clip)
            ]

        return {
            "model_info": {
                "name": spec.name,
                "algorithm": spec.algorithm,
                "reported_test_mae": spec.test_mae,
                "reported_test_rmse": spec.test_rmse,
                "is_default": spec.is_default,
                "notes": spec.notes,
            },
            "domain_applicability": {
                "domain": "PLGA microparticles cumulative release (Ablation C, Time > 1.0 day)",
                "polymer_scope": "PLGA only (LA:GA 1.0 to 5.67)",
                "feature_count": len(self.feature_builder.selected_features),
                "uncertainty_estimation_supported": False,
                "shap_supported": False,
            },
            "predictions": points,
            "overlay_models": overlays,
            "warnings": warnings,
        }

    def compare(self, formulations: Any, time_points: Any, model_name: str | None = None) -> dict[str, Any]:
        """Predict release curves for 1..10 formulations across shared time points."""
        if not isinstance(formulations, list) or len(formulations) == 0:
            raise ValidationError("'formulations' must be a non-empty list.")
        if len(formulations) > 10:
            raise ValidationError("Cannot compare more than 10 formulations in a single request.")

        cleaned_times, t_warnings = self.validate_time_points(time_points)
        results = []
        for idx, entry in enumerate(formulations):
            if not isinstance(entry, Mapping):
                raise ValidationError(f"Formulation entry at index {idx} must be an object.")
            label = str(entry.get("label") or f"Formulation {idx + 1}")
            entry_model = entry.get("model_name") or model_name or self.registry.default_model_name
            payload = entry.get("formulation", entry)
            pred = self.predict(payload, cleaned_times, model_name=entry_model)
            results.append(
                {
                    "label": label,
                    "model_name": pred["model_info"]["name"],
                    "predictions": pred["predictions"],
                    "warnings": pred["warnings"],
                }
            )

        return {
            "time_points": cleaned_times,
            "comparisons": results,
            "shared_warnings": t_warnings,
        }
