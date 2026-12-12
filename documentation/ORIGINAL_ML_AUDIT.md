# Original ML Engine Audit

All findings below were verified directly by loading the artifacts in `PolyDrugAI/original_source/outputs_v2_concise/ablation_C/` inside an isolated Python 3.11.4 virtual environment (`PolyDrugAI/.venv`) with `scikit-learn==1.6.1`, `lightgbm==4.7.0`, `catboost==1.2.10`, `xgboost==3.2.0`, `pandas==3.1.2`, `numpy==2.4.6`, `scipy==1.17.1`, and `joblib==1.6.0`.

---

## 1. Models & Algorithms Identified

All 7 saved models target **Ablation C**: regression of cumulative drug release (`Release`, fraction `0–1`) at `Time > 1.0` day using formulation descriptors and fitted PK parameters (excluding early time points).

| Model File | Python Class | Key Inspected Parameters | `MODEL_CARD.md` Test MAE | `MODEL_CARD.md` Test RMSE |
|---|---|---|---:|---:|
| `LightGBM_model.pkl` | `lightgbm.sklearn.LGBMRegressor` | `n_estimators=1741`, `max_depth=23`, `learning_rate=0.03061`, `colsample_bytree=0.7954`, `min_child_samples=34` | **0.129** | **0.201** |
| `RandomForest_model.pkl` | `sklearn.ensemble.RandomForestRegressor` | `n_estimators=147`, `max_depth=38`, `max_features=0.5796`, `max_samples=0.6878`, `min_samples_leaf=2`, `min_samples_split=4` | 0.133 | 0.199 |
| `CatBoost_model.pkl` | `catboost.core.CatBoostRegressor` | `iterations=1862`, `depth=5`, `learning_rate=0.11493`, `loss_function='MAE'`, `l2_leaf_reg=10.895`, `subsample=0.8` | 0.134 | 0.206 |
| `XGBoost_model.pkl` | `xgboost.sklearn.XGBRegressor` | Booster serialized by older XGBoost version (`get_params()` raises `AttributeError: feature_weights` under `xgboost==3.2.0`, `.predict()` succeeds) | 0.159 | 0.208 |
| `DecisionTree_model.pkl` | `sklearn.tree.DecisionTreeRegressor` | `max_depth=39`, `max_features=0.4075`, `min_samples_leaf=2`, `min_samples_split=11` | 0.161 | 0.248 |
| `NeuralNetwork_model.pkl` | `sklearn.pipeline.Pipeline` | `StandardScaler()` -> `MLPRegressor(hidden_layer_sizes=(128, 128, 64), activation='relu', alpha=0.000103, batch_size=32, early_stopping=True, learning_rate_init=0.00648, max_iter=400)` | 0.163 | 0.233 |
| `LogisticRegression_TTR_model.pkl` | `sklearn.compose.TransformedTargetRegressor` | `regressor=LinearRegression()`, `func=pipeline.core.models.logit`, `inverse_func=pipeline.core.models.inv_logit` (212 coefs, intercept `2.7399802`) | 0.271 | 0.328 |

- **Default Predictor:** `LightGBM_model.pkl` (per `MODEL_CARD.md`).
- **Serialization Format:** `joblib` / `pickle`, originally saved under `scikit-learn==1.6.1` (verified via `_sklearn_version` in `LogisticRegression_TTR_model.pkl` and `InconsistentVersionWarning` under `1.9.0`).

---

## 2. Input Feature Schema (212 Features)

All 7 models expect the exact 212 features listed in `selected_features.json` (`"selected_features_global"`, `"top_k_engineered": 200`):

1. **Direct Features (26):**
   - **Drug (4):** `Drug_MW`, `Drug_TPSA`, `Number_of_Heteroatoms`, `Drug_LogP`
   - **Polymer / Particle (7):** `Polymer_MW`, `LA_GA`, `Initial_Drug_to_Polymer_Ratio`, `Particle_Size`, `Drug_Loading_Capacity`, `Drug_Encapsulation_Efficiency`, `Surfactant_Percent`
   - **PK Parameters (8 directly + 2 in poly terms):** `KP_k`, `KP_n`, `KP_r2`, `KP_k_se`, `KP_n_se`, `Weibull_alpha`, `Weibull_beta`, `Weibull_beta_se` *(plus `Weibull_r2` and `Weibull_alpha_se` inside `poly__` terms)*
   - **Context / Temporal (7):** `Time`, `Formulation_Index`, `t_first`, `Time_bs_0`, `Time_bs_1`, `Time_bs_2`, `Time_bs_3` *(plus `t_max` and `Time_since_first_rel` inside `poly__` terms)*
2. **Engineered Polynomial Features (186):** Degree-2 squared (`poly__X^2`) and pairwise interaction (`poly__X Y`) terms.

### Preprocessing Reconstruction & Verification Findings
- **B-Spline Basis (`Time_bs_0..3`):** Inspection of `DecisionTree_model.pkl` split thresholds (`Time_bs_0` max `0.1562`, `Time_bs_1` max `0.6660`, `Time_bs_3` max `0.0934`) and `NeuralNetwork_model.pkl`'s `StandardScaler` means (`[0.101506, 0.617187, 0.270633, 0.009671]`, summing to `0.9990`) confirms a cubic B-spline basis (`degree=3`, `n_knots=2` boundary knots around `[1.0, ~75.0]`).
- **LightGBM Feature Name Sanitization:** `LightGBM_model.pkl`'s `feature_name_` replaces spaces in `173` `poly__` names with underscores (e.g., `poly__KP_k_Time_since_first_rel`), whereas `selected_features.json` and the sklearn/CatBoost/XGBoost models retain spaces (`poly__KP_k Time_since_first_rel`). Passing a DataFrame aligned to `selected_features_global` works in `LGBMRegressor.predict()`, and positional column order matches `1:1`.
- **`LogisticRegression_TTR_model.pkl` Dependency:** References `pipeline.core.models.logit` and `pipeline.core.models.inv_logit`. Unpickling fails with `ModuleNotFoundError: No module named 'pipeline'` unless a `pipeline.core.models` shim is registered in `sys.modules`.

---

## 3. Supported vs. Unsupported Capabilities

Verified directly from saved model objects and repository files:

| Capability | Supported? | Evidence |
|---|---|---|
| Individual drug-release prediction (single formulation + time point > 1d) | **Yes** | `model.predict(X)` returns scalar release fraction per row |
| Release trajectory prediction across multiple time points | **Yes** | Vectorized `model.predict(X)` over a time array (`Time > 1.0`) |
| Prediction at arbitrary time points (`> 1.0` day) | **Yes (with plateau > ~75d)** | Tree models plateau once `Time` exceeds upper spline knot (~75d) |
| Experimental vs. predicted comparison | **Yes (via `standardized_df.pkl`)** | `standardized_df.pkl` holds `Release` ground truth for 347 formulations |
| Global feature importance (tree split/gain) | **Partial** | Exposed on `LightGBM`, `RandomForest`, `CatBoost`, `XGBoost`, `DecisionTree` (note: on the 212 engineered features, not collapsed to base descriptors) |
| SHAP explainability | **No** | `shap` is not installed/listed and no SHAP explainer or precomputed values exist in the repo |
| Uncertainty estimation / prediction intervals | **No** | No quantile models, conformal intervals, or ensemble variance wrappers exist in `saved_models/` |

---

## 4. Empirical Execution Verification (All 7 Models)

Executed in `PolyDrugAI/.venv` on **Formulation 1** (`Time > 1.0`, 15 time points from `1.89` to `237.73` days, calibrated `t_first=0.408876`, `t_max=0.48`) and on all `4,410` rows of `standardized_df.pkl` with `Time > 1.0` (mixed train+test, for execution and range auditing only):

- **All 7 models loaded and predicted without runtime errors.**
- **Mixed Train+Test (`N = 4,410`) Output Bounds:**
  - `LightGBM`: `min=0.0018`, `max=1.1385` (`118` predictions `> 1.0`)
  - `RandomForest`: `min=0.0273`, `max=1.0338` (`22` predictions `> 1.0`)
  - `CatBoost`: `min=-0.0215`, `max=1.1474` (`17` predictions `< 0`, `152` `> 1.0`)
  - `XGBoost`: `min=0.1515`, `max=0.8980` (`0` out-of-bounds)
  - `DecisionTree`: `min=0.0089`, `max=1.0486` (`164` predictions `> 1.0`)
  - `NeuralNetwork`: `min=-0.0664`, `max=1.4016` (`19` `< 0`, `234` `> 1.0`)
  - `LogisticRegression_TTR`: `min=0.2688`, `max=0.9856` (`0` out-of-bounds due to `inv_logit`)
