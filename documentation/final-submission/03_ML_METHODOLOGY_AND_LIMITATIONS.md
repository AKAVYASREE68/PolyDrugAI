# 03 — ML Methodology, Seven Models & Scientific Limitations

## 1. Upstream Attribution & Preservation

All machine-learning artifacts in `PolyDrugAI/original_source/outputs_v2_concise/` originate untouched from:  
`Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI` (`e04529edbf4b07b1780fc99185f696c25f215ff3`, Hasan Alabsi, Ahmad Zuhier Mohammad Bahlool, Abdelrahman Bizzari — RCSI).

- **Dataset:** `standardized_df.pkl` (`5,265` rows total; `4,410` Ablation C rows with `Time > 1.0` day across `347` unique formulations and `94` unique drugs).
- **212-Feature Pipeline ([feature_builder.py](file:///D:/New%20Folder/PolyDrugAI/backend/ml_engine/feature_builder.py)):** Reconstructs exact `selected_features_global` from `21` descriptor inputs + `Time` + calibrated `Formulation_Index` (`179.0`), `t_first` (`0.408876`), `t_max` (`0.48`), cubic B-spline basis (`Time_bs_0..3`, knots `[1.0, 75.0]`), and polynomial/interaction terms. Verified numerical parity (`rtol=1e-6`, `atol=1e-6`) across all 7 models in [test_ml_parity.py](file:///D:/New%20Folder/PolyDrugAI/tests/test_ml_parity.py).

---

## 2. Seven Supported Ablation C Models

Metrics below are quoted directly from upstream `original_source/MODEL_CARD.md`:

| Model Name | Algorithm | Hold-out MAE | Hold-out RMSE | Scientific Behavior Notes |
|---|---|---:|---:|---|
| **LightGBM** *(Default)* | LightGBM Regressor (`1741` trees) | `0.129` | `0.201` | Lowest MAE; selected as default predictor. |
| **RandomForest** | Random Forest Regressor (`147` trees) | `0.133` | `0.199` | Lowest reported hold-out RMSE. |
| **CatBoost** | CatBoost Regressor (`1862` iterations, MAE loss) | `0.134` | `0.206` | Unbounded regression; raw values can dip slightly below `0.0` or exceed `1.0`. |
| **XGBoost** | XGBoost Regressor | `0.159` | `0.208` | Gradient boosted ensemble. |
| **DecisionTree** | CART Decision Tree (`max_depth=39`) | `0.161` | `0.248` | Piecewise step-like release curve. |
| **NeuralNetwork** | `StandardScaler` + MLP (`128, 128, 64`) | `0.163` | `0.233` | Sensitive to scaling; extrapolates `> 1.0` past ~75 days. |
| **LogisticRegression_TTR** | `TransformedTargetRegressor` (logit / inv_logit) | `0.271` | `0.328` | Linear regression in logit-transformed release space. |

---

## 3. Scientific Limitations & Disclaimers (Mandatory)

1. **PLGA Microparticles Only:** Training corpus covers **PLGA** (`LA:GA` ratios `1.0` [50:50] to `5.67` [85:15], `Polymer_MW` `2.3–215.0 kDa`, `Particle_Size` `0.586–382.8 µm`). Predictions for non-PLGA polymers, hydrogels, liposomes, or *in vivo* pharmacokinetics are invalid extrapolations.
2. **Temporal Restriction (`Time > 1.0` day):** Ablation C excludes burst release (`t <= 1.0d`). Requests with `Time <= 1.0` are rejected (`HTTP 400`). Tree models plateau above ~75 days (`95%` of training rows have `t <= 60d`).
3. **Identifier Feature Leakage:** `selected_features_global` contains `17/212` `Formulation_Index` features (`8.03%` LightGBM split importance). Fixed to median `179.0` for unseen custom inputs.
4. **Pre-Fitted PK Parameter Dependency:** All 10 Korsmeyer–Peppas and Weibull descriptors are required inputs (in upstream data, `80.4%` had `KP_fit_failed=True` and `61.7%` had `Weibull_fit_failed=True`).
5. **Raw Output Transparency:** API returns both `release_fraction_raw` and `[0, 1]` clipped `release_fraction_clipped` alongside out-of-distribution and non-monotonicity warnings.
6. **Unsupported Explainability/UQ:** Native SHAP explanations and prediction intervals are **not** supported (`shap_supported: false`, `uncertainty_estimation_supported: false`) and are never fabricated.
7. **No Clinical Validation:** PolyDrug AI is for academic exploratory research only and does not establish clinical safety, therapeutic efficacy, or regulatory compliance.
8. **Upstream Redistribution Notice:** Upstream `original_source/` contains **no `LICENSE` file**; binary `.pkl` models and `standardized_df.pkl` are excluded from downloadable GitHub release bundles.
