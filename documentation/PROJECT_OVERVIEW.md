# Project Overview – PolyDrug AI (Phase 0 & 1 Audit)

## 1. Upstream Repository Provenance & Attribution

- **Project Name (Original):** Predictive Modelling of Drug Release from PLGA Microparticles Using AI
- **Source Repository:** `https://github.com/Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI`
- **Cloned Local Path (Untouched):** `PolyDrugAI/original_source/` (with an additional pristine backup at `original-repo/`)
- **Recorded Git Commit Hash:** `e04529edbf4b07b1780fc99185f696c25f215ff3` (`Update: readme modified`, `2026-02-21 23:28:00 +0300`)
- **Initial Commit Hash:** `dbe2ee0136029512c5cbb55ff9480053ce19df60` (`Initial commit: project info, model card, predictor link`, `2026-02-21 23:22:56 +0300`)
- **Commit Author:** `hassanabsi <halabsi012@gmail.com>`
- **Associated Research Attribution:** Hasan Alabsi, Ahmad Zuhier Mohammad Bahlool, and Abdelrahman Bizzari (*"Predictive modelling of drug release from PLGA microparticles using artificial intelligence and machine learning"*, *Next Research*, 2026; Royal College of Surgeons in Ireland [RCSI] / Pharmaceutical-ML-lab).
- **License Status:** **No `LICENSE` file is present** in `PolyDrugAI/original_source/`. PolyDrug AI preserves all upstream attribution, model card citations, and repository references, and marks the missing upstream OSI license as a compliance item to clarify or acknowledge before public redistribution.

---

## 2. Cloned Repository File Inventory

Inspected directly inside `PolyDrugAI/original_source/`:

| File Path (relative to `original_source/`) | Size (bytes) | Role |
|---|---:|---|
| `.gitignore` | 28 | OS ignore rules (`.DS_Store`, `Thumbs.db`) |
| `README.md` | 1,354 | Project summary, hosted Streamlit URL (`plga-predictor-app`), artifact table |
| `MODEL_CARD.md` | 1,921 | Ablation C task summary, hold-out MAE/RMSE metrics, inputs, intended use |
| `requirements-streamlit.txt` | 66 | Lists `streamlit>=1.28.0` and references `predict_app.py` |
| `outputs_v2_concise/data/standardized_df.pkl` | 1,133,663 | Harmonized PLGA release dataset (`5,265` rows × `33` columns) |
| `outputs_v2_concise/ablation_C/analysis/selected_features.json` | 7,955 | Ordered list of `212` model input features (`selected_features_global`) |
| `outputs_v2_concise/ablation_C/saved_models/LightGBM_model.pkl` | 5,958,242 | Default predictor (`LGBMRegressor`, 1,741 trees) |
| `outputs_v2_concise/ablation_C/saved_models/CatBoost_model.pkl` | 1,134,121 | `CatBoostRegressor` (1,862 iterations) |
| `outputs_v2_concise/ablation_C/saved_models/RandomForest_model.pkl` | 16,525,704 | `RandomForestRegressor` (147 trees, `scikit-learn==1.6.1`) |
| `outputs_v2_concise/ablation_C/saved_models/XGBoost_model.pkl` | 1,067,437 | `XGBRegressor` |
| `outputs_v2_concise/ablation_C/saved_models/NeuralNetwork_model.pkl` | 644,243 | `Pipeline(StandardScaler, MLPRegressor(128, 128, 64))` |
| `outputs_v2_concise/ablation_C/saved_models/DecisionTree_model.pkl` | 94,258 | `DecisionTreeRegressor` (`max_depth=39`) |
| `outputs_v2_concise/ablation_C/saved_models/LogisticRegression_TTR_model.pkl` | 9,291 | `TransformedTargetRegressor(LinearRegression, logit/inv_logit)` |

---

## 3. Major Discovery: Artifact-Only Release Repository

Inspection confirms that the upstream GitHub repository is a **model-artifact and documentation release repository**, not the full training/application codebase:
- **Absent from GitHub repo:** `predict_app.py` (referenced in `requirements-streamlit.txt`), `pipeline/` training source code (referenced by `LogisticRegression_TTR_model.pkl` as `pipeline.core.models`), training/evaluation scripts, dataset-curation scripts, and unit tests.
- **Present in GitHub repo:** The 7 pre-trained Ablation C `.pkl` models, the 212-feature schema (`selected_features.json`), the standardized dataset (`standardized_df.pkl`), and `MODEL_CARD.md` metrics.

---

## 4. Existing Data Flow Architecture

```text
+-----------------------------------------------------------------------+
| Upstream Training Pipeline (Not Committed to Public GitHub Repo)      |
|  - Harmonized PLGA dataset -> standardized_df.pkl (5,265 x 33)        |
|  - Ablation C filter: Time > 1.0 day, formulation-group split (20%    |
|    test hold-out), B-spline Time basis + deg-2 poly interactions      |
|  - Top 212 features -> selected_features.json                         |
|  - 7 trained models -> outputs_v2_concise/ablation_C/saved_models/*.pkl|
+-----------------------------------------------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
| Public GitHub Repository (original_source/)                           |
|  - README.md -> links to external Streamlit Cloud deployment          |
|  - MODEL_CARD.md -> documents LightGBM default & test MAE/RMSE        |
|  - saved_models/*.pkl + selected_features.json + standardized_df.pkl  |
+-----------------------------------------------------------------------+
                                    |
                                    v (External deployment; script absent)
+-----------------------------------------------------------------------+
| Hosted Streamlit App (plga-predictor-app-...streamlit.app)            |
|  - Inputs: formulation descriptors + PK params + time grid            |
|  - Presets: Slow / Medium / Fast release profiles                     |
|  - Output: predicted cumulative release curves (0-1 fraction)         |
+-----------------------------------------------------------------------+
```

---

## 5. PolyDrug AI Customization Target

PolyDrug AI will preserve these 7 original trained `.pkl` models and the `standardized_df.pkl` reference dataset untouched, wrap them behind a validated Python Flask ML API (`backend/`), and expose researcher/admin workflows across:
- **Web Application (`web/`):** React.js + Vite + Tailwind CSS + Recharts + Firebase SDK (14 screens).
- **Native Android App (`android/`):** Kotlin + Jetpack Compose + Material Design 3 + Retrofit + Firebase Auth/Firestore.
- **Cloud Backend Services (`firebase/`):** Firebase Auth, Cloud Firestore, Firebase Storage, and role-based security rules.
