# PolyDrug AI – Production Deployment Guide & Readiness Audit

This guide documents the deployment architecture and blockers for hosting **PolyDrug AI** publicly across **Vercel** (React frontend), **Render** (Flask ML + Report Storage API), **Firebase** (`polydrugai`), **Supabase Storage** (`polydrug-reports`), and **Native Android** (`com.polydrugai.app`).

---

## 1. Critical Deployment Blockers Found During Audit

1. **Nested `.git` in `original_source/` (CRITICAL for Render):**
   - `PolyDrugAI/` is not yet initialized as a Git repository, whereas `PolyDrugAI/original_source/` contains its own `.git` folder (`Pharmaceutical-ML-lab/...`, commit `e04529e`).
   - If you run `git init` at `PolyDrugAI/` and push to GitHub without handling `original_source/.git`, Git records `original_source` as a broken gitlink/submodule reference without URL metadata—causing **Render** to check out an empty `original_source/` folder and fail at startup because all 7 `.pkl` files and `standardized_df.pkl` will be missing!
   - **Required Resolution Before Pushing to GitHub:**
     - Keep `d:\New Folder\original-repo\` untouched as the pristine backup.
     - Register `original_source` cleanly as a Git submodule (`git submodule add https://github.com/Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI.git original_source`), **or** in your deployment Git repository remove only the nested `.git` index if you want the 27 MB of original artifacts committed directly (never modify the `.pkl` files, `README.md`, or `MODEL_CARD.md`).
2. **Render Root Directory Must Be Repository Root (`.`):**
   - [backend/config/settings.py](file:///d:/New%20Folder/PolyDrugAI/backend/config/settings.py) loads models from `PolyDrugAI/original_source/outputs_v2_concise/`.
   - Therefore `original_source/` **must** be present in the Render deployment, and Render's **Root Directory** must be `.` (not `backend/`), as configured in [render.yaml](file:///d:/New%20Folder/PolyDrugAI/render.yaml).
3. **Production WSGI Server & Memory Fit:**
   - Added `gunicorn==23.0.0`, [backend/wsgi.py](file:///d:/New%20Folder/PolyDrugAI/backend/wsgi.py), and [backend/runtime.txt](file:///d:/New%20Folder/PolyDrugAI/backend/runtime.txt) (`python-3.11.9`) so Render installs prebuilt manylinux wheels for `scikit-learn==1.6.1`, `lightgbm`, `catboost`, and `xgboost`.
   - Start command uses `--workers 1 --threads 4 --timeout 120` so all 7 `.pkl` models load once inside Render Free's 512 MB RAM budget.
4. **Live Cloud Credentials & Databases Pending:**
   - `SUPABASE_SECRET_KEY` is not yet set (must be added as a secret env var in Render Dashboard; never commit `.env`).
   - Cloud Firestore `(default)` database on `polydrugai` previously returned `404 NOT_FOUND` during live verification; ensure `(default)` exists and [firestore.rules](file:///d:/New%20Folder/PolyDrugAI/firebase/firestore.rules) + [firestore.indexes.json](file:///d:/New%20Folder/PolyDrugAI/firebase/firestore.indexes.json) are deployed.
   - Add your deployed Vercel domain (`<app>.vercel.app`) to **Firebase Console -> Authentication -> Settings -> Authorized domains**.

---

## 2. Backend Deployment (Render)

Configured via [render.yaml](file:///d:/New%20Folder/PolyDrugAI/render.yaml):
- **Root Directory:** `.` (repository root containing `backend/` and `original_source/`)
- **Runtime:** Python `3.11.9` ([.python-version](file:///d:/New%20Folder/PolyDrugAI/.python-version), [backend/runtime.txt](file:///d:/New%20Folder/PolyDrugAI/backend/runtime.txt))
- **Build Command:** `pip install --no-cache-dir -r backend/requirements.txt`
- **Start Command:** `gunicorn --chdir . --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 120 backend.wsgi:app`
- **Health Check:** `/api/health`
- **Required Render Environment Variables:**
  - `PYTHON_VERSION=3.11.9`
  - `FIREBASE_PROJECT_ID=polydrugai`
  - `SUPABASE_URL=https://oiswayqphopjvybxfhry.supabase.co`
  - `SUPABASE_BUCKET=polydrug-reports`
  - `SUPABASE_SECRET_KEY=<your-supabase-secret-key>` *(secret — never commit)*
  - `ALLOWED_ORIGINS=https://<your-vercel-domain>.vercel.app`

---

## 3. Frontend Deployment (Vercel)

- **Root Directory:** `web`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** [web/vercel.json](file:///d:/New%20Folder/PolyDrugAI/web/vercel.json) rewrites all non-file routes to `/index.html` so React Router deep links never 404.
- **Required Vercel Environment Variables:**
  - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`
  - **Do NOT add any Supabase variables to Vercel.**

---

## 4. Native Android Production Build (`PolyDrugAI/android/`)

- [android/app/build.gradle.kts](file:///d:/New%20Folder/PolyDrugAI/android/app/build.gradle.kts) reads optional `-PPOLYDRUG_API_URL` at compile time (`BuildConfig.DEFAULT_API_BASE_URL`, defaulting to `http://10.0.2.2:5000` for emulator development).
- To build an APK targeting your Render backend:
  ```powershell
  gradle assembleRelease -PPOLYDRUG_API_URL=https://<your-render-service>.onrender.com
  ```
- Place `google-services.json` locally at `android/app/google-services.json` (excluded from Git via [PolyDrugAI/.gitignore](file:///d:/New%20Folder/PolyDrugAI/.gitignore)).

---

## 5. Git & Credential Protection

[PolyDrugAI/.gitignore](file:///d:/New%20Folder/PolyDrugAI/.gitignore) excludes `.venv/`, `node_modules/`, `web/dist/`, `android/.gradle/`, `android/app/build/`, `android/local.properties`, `backend/.env`, `web/.env`, `android/app/google-services.json`, `*.jks`, `*.keystore`, and `*firebase-adminsdk*.json`.
