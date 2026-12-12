# Phase 2 Implementation Plan (Python Flask ML API)

*This plan awaits user approval before any Phase 2 code is written.*

---

## 1. Objectives

Expose the 7 preserved Ablation C models and `standardized_df.pkl` reference catalog through a verified, documented Flask REST API consumed identically by both the React web app and the native Kotlin Android app.

---

## 2. Step-by-Step Build Plan

1. **Backend Skeleton & Pinned Dependencies (`backend/requirements.txt`):**
   - Pin `scikit-learn==1.6.1`, `lightgbm==4.7.0`, `catboost==1.2.10`, `xgboost==3.2.0`, `pandas==3.1.2`, `numpy==2.4.6`, `scipy==1.17.1`, `joblib==1.6.0`, `flask`, `flask-cors`, `pytest`.
2. **ML Engine (`backend/ml_engine/`):**
   - `compat.py`: Register `pipeline.core.models` (`logit`, `inv_logit`) in `sys.modules` before `joblib.load()` so `LogisticRegression_TTR_model.pkl` loads without modifying the `.pkl`.
   - `feature_builder.py`: Build the exact 212-feature DataFrame aligned to `selected_features.json['selected_features_global']` (`Time_bs_0..3` cubic B-spline basis, calibrated `t_first`/`t_max`/`Time_since_first_rel`, neutral `Formulation_Index` default `179` when predicting new formulations, and 186 `poly__` terms via `pd.concat` without DataFrame fragmentation).
   - `model_registry.py`: Load all 7 `.pkl` models read-only from `original_source/`, cache them at startup, and attach verified `MODEL_CARD.md` evaluation metrics and domain disclaimers.
3. **Reference Catalog Service (`backend/services/reference_service.py`):**
   - Extract unique drug signatures (94), polymer configurations, and representative Slow / Medium / Fast PLGA microparticle presets directly from `standardized_df.pkl` (no fabricated presets).
4. **Validation & Prediction Service (`backend/services/prediction_service.py`):**
   - Validate required fields, finite numeric types, non-empty strictly positive `time_points` (`> 1.0` day; warn or reject `<= 1.0` day per Ablation C boundary), and valid `model_name`.
   - Return both `release_fraction_raw` and `release_fraction_clipped` (`[0.0, 1.0]`), `release_percent`, `warnings[]` (e.g. out-of-distribution inputs, `Time > 75d` tree saturation, non-monotonic warning if detected, `LA_GA` outside `[1.0, 5.67]`), and model metadata.
5. **Flask Blueprints (`backend/api/` & `backend/app.py`):**
   - `GET /api/health`
   - `GET /api/models`
   - `GET /api/reference/datasets` (presets, parameter bounds from `standardized_df.pkl`, sample drugs/polymers)
   - `POST /api/predict`
   - `POST /api/compare`
6. **Automated Test Suite (`tests/`):**
   - Model loading & schema alignment tests for all 7 `.pkl` models.
   - Prediction parity tests comparing API outputs against direct `model.predict()` calls on reference formulations from `standardized_df.pkl`.
   - Validation & error-handling tests (`400`, `404`, invalid types, `Time <= 1.0`, missing fields).

---

## 3. Verification Gate Before Phase 3 (React + Firebase)

Phase 2 is complete only when `pytest` passes 100% of unit, parity, and Flask API integration tests after the final edit, and `GET /api/health` confirms all 7 original `.pkl` models are loaded and serving.
