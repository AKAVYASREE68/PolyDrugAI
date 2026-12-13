# PolyDrug AI — ML Pipeline Explained

**Source Artifacts (Read-Only):** `PolyDrugAI/original_source/outputs_v2_concise/`
**Upstream Reference:** `Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI` (`e04529edbf4b07b1780fc99185f696c25f215ff3`)

---

## 1. Preserved Models & Reported Hold-Out Performance (`MODEL_CARD.md`)

All 7 serialized estimators were trained on **Ablation C** (`Time > 1.0 day` cumulative release fraction, 212 selected features) using an 80/20 formulation hold-out split:

| Model Key | Algorithm | Hold-out MAE | Hold-out RMSE | Notes |
|---|---|---|---|---|
| `LightGBM` | LightGBM Regressor (1,741 trees) | **0.129** | 0.201 | Upstream default predictor |
| `RandomForest` | Random Forest Regressor (147 trees) | 0.133 | **0.199** | Lowest test RMSE |
| `CatBoost` | CatBoost Regressor (1,862 iterations, MAE loss) | 0.134 | 0.206 | Raw output can slightly cross `[0, 1]` |
| `XGBoost` | XGBoost Regressor | 0.159 | 0.208 | Gradient boosted trees |
| `DecisionTree` | Decision Tree Regressor (`max_depth=39`) | 0.161 | 0.248 | Single CART tree; step-wise |
| `NeuralNetwork` | `StandardScaler` + `MLPRegressor (128, 128, 64)` | 0.163 | 0.233 | Extrapolates `> 1.0` beyond ~100d |
| `LogisticRegression_TTR` | `TransformedTargetRegressor(LinearRegression, logit/inv_logit)` | 0.271 | 0.328 | Requires `pipeline.core.models` shim |

*(Parity verified in `tests/test_ml_parity.py`: API outputs match direct `joblib.load()` execution on all 7 models.)*

---

## 2. The 212-Feature Engineering Pipeline (`feature_builder.py`)

From `selected_features.json` (`selected_features_global`, exact length **212**):
1. **21 Required Formulation & PK Descriptors:**
   - **Drug (4):** `Drug_MW`, `Drug_TPSA`, `Number_of_Heteroatoms`, `Drug_LogP`
   - **Polymer (2):** `Polymer_MW` (kDa), `LA_GA` ratio
   - **Formulation (5):** `Initial_Drug_to_Polymer_Ratio`, `Particle_Size` (µm), `Drug_Loading_Capacity` (`0–1`), `Drug_Encapsulation_Efficiency` (`0–100%`), `Surfactant_Percent` (`0–100%`)
   - **Pre-fitted Kinetics (10):** `KP_k`, `KP_n`, `KP_r2`, `KP_k_se`, `KP_n_se`, `Weibull_alpha`, `Weibull_beta`, `Weibull_r2`, `Weibull_alpha_se`, `Weibull_beta_se`
2. **Time & Baseline Features:**
   - `Time` (days, strictly `> 1.0`), `Formulation_Index` (default `179.0`), `t_first` (default `0.408876`), `t_max` (default `0.48`), `Time_since_first_rel = clip(Time - t_first, min=0)`.
3. **Cubic B-Spline Basis (`Time_bs_0`..`Time_bs_3`):**
   - `SplineTransformer(n_knots=2, degree=3, include_bias=True, extrapolation="constant")` fitted on `[[1.0], [75.0]]`.
4. **Degree-2 Polynomial Interactions (`poly__*`):**
   - Squares (`feat^2`) and pairwise products (`left right`) computed deterministically in `AblationCFeatureBuilder.build_matrix()` and reindexed strictly to `selected_features_global`.

---

## 3. Raw Outputs vs. Derived Clipped Values

Pointwise unconstrained regressors (`CatBoost`, `NeuralNetwork`, `LightGBM`, `DecisionTree`) can output values slightly `< 0` or `> 1` (especially under long extrapolation `> 75` days), and `LogisticRegression_TTR` / pointwise trees are not monotonically constrained over time. PolyDrug AI **never conceals or smooths raw predictions**:
- `release_fraction_raw`: exact unclipped model prediction (`float`)
- `release_fraction_clipped`: `np.clip(raw, 0.0, 1.0)` (clearly marked as derived)
- `release_percent`: `release_fraction_clipped * 100`
- `warnings[]`: explicit per-model notices for both `primary_model` and `overlay_models` whenever predictions exceed `[0, 1]`, decrease across ascending times, or inputs fall outside training bounds.
