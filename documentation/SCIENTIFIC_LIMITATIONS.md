# Scientific Limitations & Applicability Boundaries

Every limitation below is grounded in direct inspection of `PolyDrugAI/original_source/MODEL_CARD.md`, `selected_features.json`, `standardized_df.pkl`, and execution tests on the 7 saved `.pkl` models.

---

## 1. Strict Polymer & Formulation Domain (PLGA Microparticles Only)

- **Polymer Scope:** All 347 formulations in `standardized_df.pkl` use PLGA with `LA_GA` ratios strictly between `1.0` (50:50 LA:GA, 251 formulations) and `5.67` (85:15 LA:GA, 4 formulations), `Polymer_MW` between `2.3` and `215.0 kDa`, and `Particle_Size` between `0.586` and `382.8 µm`.
- **Inapplicability Outside Domain:** Despite the platform name *PolyDrug AI*, the underlying ML models were **not** trained on non-PLGA polymers (e.g., PCL, PEG-PLGA diblocks, hydrogels, liposomes, dendrimers), non-microparticle geometries, or *in vivo* pharmacokinetics. Predictions for non-PLGA systems are scientifically invalid extrapolations and must carry explicit UI/API domain warnings.

---

## 2. Temporal Domain & Extrapolation Limits

- **Lower Cutoff (`Time > 1.0` day):** Per `MODEL_CARD.md`, Ablation C is explicitly restricted to `Time > 1.0` day. It does **not** model initial burst release at `0–24 hours` (`t ≤ 1.0` day).
- **Upper Time Saturation (`> ~75` days):** `95%` of formulations in `standardized_df.pkl` have maximum observation time `≤ 60.0` days (`90% ≤ 42.06` days; median max `28.0` days). Because the cubic B-spline basis (`Time_bs_0..3`) saturates past the upper knot (`~75` days), tree-based models (`LightGBM`, `RandomForest`, `CatBoost`, `XGBoost`, `DecisionTree`) output flat constant predictions beyond `~108` days (verified on Formulation 1), whereas `NeuralNetwork` extrapolates unboundedly above `1.0` (reaching `1.2690` at `237.73` days).

---

## 3. Feature Leakage & Identifier Dependence (`Formulation_Index`)

- `selected_features.json` includes `Formulation_Index` (an arbitrary integer identifier `1..451`) plus 16 `poly__Formulation_Index ...` interaction terms (`17 / 212` features).
- **Measured Split Importance Share:** `Formulation_Index` features account for **`8.03%`** of `LightGBM` split importances, **`6.40%`** of `CatBoost` importances, and **`5.47%`** of `RandomForest` importances.
- **Consequence:** For a genuinely new unseen formulation entered by a researcher, `Formulation_Index` carries no physical or chemical meaning. Fixing `Formulation_Index` to a neutral training reference (e.g., median `179`) avoids arbitrary shifts, but this identifier leakage remains an inherent flaw of the frozen upstream models.

---

## 4. Dependence on Pre-Fitted PK Parameters & Fit Failures

- Ablation C requires 10 Korsmeyer–Peppas and Weibull parameters (`KP_k`, `KP_n`, `KP_r2`, `KP_k_se`, `KP_n_se`, `Weibull_alpha`, `Weibull_beta`, `Weibull_r2`, `Weibull_alpha_se`, `Weibull_beta_se`) as **inputs** to predict cumulative release.
- In `standardized_df.pkl`, **`80.4%`** of formulations (`279/347`) have `KP_fit_failed=True` and **`61.7%`** (`214/347`) have `Weibull_fit_failed=True` (including `6` with negative `Weibull_r2` down to `-8.1034`), meaning fallback/bounded parameter estimates were heavily baked into training.
- Practically, when a researcher screens a *de novo* formulation without prior release measurements, PK parameters must either be supplied as hypothesis inputs or taken from reference presets—not confused with purely *ab initio* descriptor-only prediction.

---

## 5. Missing Preprocessing Code (`t_first`, `t_max`, `Time_bs_*`)

- Because `predict_app.py` and `pipeline/` are absent from the public GitHub repository, the exact training-time computation of `t_first`, `t_max`, `Time_since_first_rel`, and the `Time_bs_0..3` spline knots had to be inferred from `NeuralNetwork_model.pkl`'s embedded `StandardScaler` (`mean_`, `scale_`) and `DecisionTree_model.pkl` split thresholds.
- Any tiny discrepancy in `t_first`/`t_max` can dramatically destabilize `NeuralNetwork_model.pkl` (verified empirically: setting `t_max = max(Time)` caused `NeuralNetwork` to predict `~30.0–32.6` instead of `0–1`, whereas `t_max ≈ 0.48` restored `0–1` scaling).

---

## 6. Physical Plausibility & Explainability Gaps

1. **Unbounded Outputs:** Models do not enforce `[0, 1]` bounds (`CatBoost` produced `-0.0215`, `LightGBM` produced `1.1385`, `NeuralNetwork` produced `1.4016` on `df_gt1`). Any API clipping to `[0.0, 1.0]` must be reported transparently alongside raw prediction flags.
2. **Non-Monotonic Curves:** Pointwise regression models (`LightGBM`, `RandomForest`, `CatBoost`, `DecisionTree`) can predict temporary decreases in cumulative drug release as `Time` increases (verified on Formulation 1 between `1.89` and `48.76` days).
3. **No Native Uncertainty or SHAP:** Neither prediction intervals nor SHAP explainers exist in the upstream artifacts. PolyDrug AI must **not** fabricate SHAP plots or confidence intervals.

---

## 7. Upstream Attribution & Licensing Notice

- **Original Repository:** `Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI` (`e04529edbf4b07b1780fc99185f696c25f215ff3`) by Hasan Alabsi, Ahmad Zuhier Mohammad Bahlool, and Abdelrahman Bizzari (RCSI / Pharmaceutical-ML-lab).
- **Licensing Status:** The upstream GitHub repository contains **no `LICENSE` file**. PolyDrug AI preserves `original_source/` unmodified as a submodule and cites original authorship across UI, API, and PDF exports; public redistribution of the upstream model binaries/dataset remains subject to author permission.
