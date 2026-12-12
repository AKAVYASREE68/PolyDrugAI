# GitHub & Render First-Deployment Preparation Plan

## 1. Current Git Repository State (Inspected)
- **`D:\New Folder\PolyDrugAI\.git`:** Does **not** exist (`False`). `PolyDrugAI/` is not yet initialized as a Git repository.
- **`D:\New Folder\PolyDrugAI\original_source\.git`:** **Exists** (`True`). Points to `https://github.com/Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI.git` at commit `e04529edbf4b07b1780fc99185f696c25f215ff3` (`working tree clean`).
- **`D:\New Folder\original-repo\.git`:** **Exists** (`True`). Separate untouched pristine backup at commit `e04529edbf4b07b1780fc99185f696c25f215ff3` (`working tree clean`).

### Why `original_source/.git` Must Be Handled Carefully
If `git init` and `git add .` are run directly at `PolyDrugAI/` while `original_source/.git` exists without a `.gitmodules` file, Git records `original_source` as a **bare gitlink (broken submodule)**—meaning GitHub and Render will see an empty `original_source/` folder and fail at startup when `backend/config/settings.py` tries to load the 7 `.pkl` models.

---

## 2. File Size & GitHub Limit Audit
- **Total estimated tracked repository size (`PolyDrugAI/`):** **`25.89 MB`** (excluding `.venv/`, `node_modules/`, `dist/`, `build/`, `.gradle/`, and secret files).
- **Original ML artifacts (`original_source/outputs_v2_concise/`):**
  - `RandomForest_model.pkl`: `15.760 MB`
  - `LightGBM_model.pkl`: `5.682 MB`
  - `CatBoost_model.pkl`: `1.082 MB`
  - `standardized_df.pkl`: `1.081 MB`
  - `XGBoost_model.pkl`: `1.018 MB`
  - `NeuralNetwork_model.pkl`: `0.614 MB`
  - `DecisionTree_model.pkl`: `0.090 MB`
  - `LogisticRegression_TTR_model.pkl`: `0.009 MB`
  - `selected_features.json`: `0.008 MB`
- **GitHub Compatibility:** Every file is well below GitHub's `50 MB` warning threshold and `100 MB` hard limit; total size (`25.89 MB`) requires **no Git LFS**.

---

## 3. Proposed Git Strategies (Awaiting Approval Before Execution)

### Option A (Recommended – Submodule Preserving `original_source/.git`)
1. Initialize Git in `D:\New Folder\PolyDrugAI`: `git init -b main`.
2. Register `original_source` cleanly in `.gitmodules` pointing to `https://github.com/Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI.git` pinned at `e04529edbf4b07b1780fc99185f696c25f215ff3` (no `.git` folder deleted, full upstream history preserved, `original-repo/` untouched).
3. Render automatically clones `.gitmodules` submodules when `rootDir: .` ([render.yaml](file:///d:/New%20Folder/PolyDrugAI/render.yaml)), making `original_source/outputs_v2_concise/` directly readable at runtime.
4. *Trade-off:* Render build relies on the upstream GitHub repo staying publicly accessible.

### Option B (Self-Contained Deployment Repo + Separate Pristine Backup)
1. Preserve `D:\New Folder\original-repo\` (and optionally export `git -C original_source bundle create ../original_source_history.bundle --all` outside `PolyDrugAI/`).
2. Remove only the nested `.git` directory inside `PolyDrugAI/original_source/` (leaving all ML models, `standardized_df.pkl`, `README.md`, and `MODEL_CARD.md` untouched) so `original_source/` is committed directly as regular files inside the `PolyDrugAI` repository.
3. *Trade-off:* Modifies `.git` inside `PolyDrugAI/original_source/`, but guarantees 100% self-contained Render deployments without external submodule network fetches.

---

## 4. Credential Protection (`.gitignore` Verified)
[PolyDrugAI/.gitignore](file:///d:/New%20Folder/PolyDrugAI/.gitignore) protects:
- `backend/.env`, `web/.env`, `web/.env.local`, `.env`, `.env.*` (while keeping `backend/.env.example` and `web/.env.example`)
- `android/app/google-services.json`, `google-services.json` (while keeping `google-services.json.template`)
- `*firebase-adminsdk*.json`, `*service-account*.json`, `*service_account*.json`, `*.pem`, `*.p12`, `*.key`, `*.jks`, `*.keystore`, `keystore.properties`
- `.venv/`, `web/node_modules/`, `web/dist/`, `android/.gradle/`, `android/app/build/`, `android/local.properties`

---

## 5. Render Runtime Verification
- [render.yaml](file:///d:/New%20Folder/PolyDrugAI/render.yaml) sets `rootDir: .` and runs `gunicorn --chdir . --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 120 backend.wsgi:app`.
- [backend/config/settings.py](file:///d:/New%20Folder/PolyDrugAI/backend/config/settings.py) resolves `PROJECT_ROOT / "original_source" / "outputs_v2_concise"` relative to `PolyDrugAI/`, and [backend/app.py](file:///d:/New%20Folder/PolyDrugAI/backend/app.py) fails fast with an explicit error if `SAVED_MODELS_DIR` is missing.
