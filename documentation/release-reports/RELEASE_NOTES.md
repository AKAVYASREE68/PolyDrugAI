# PolyDrug AI — Release Notes (`v1.0.0-rc.1` / Candidate for `v1.0.0`)

**Platform:** PolyDrug AI — Intelligent Polymer–Drug Conjugate Analytics and Controlled Drug Release Prediction System  
**Repository:** `https://github.com/AKAVYASREE68/PolyDrugAI`  
**Recommended Release Type:** Pre-release Candidate (`v1.0.0-rc.1`) pending Android release signing & live deployment sync  
**Commit:** `4e978f5` (`main`)

---

## 1. Project Overview

PolyDrug AI transforms the academic PLGA microparticle drug-release ML research engine from **Pharmaceutical-ML-lab** (`Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI`, commit `e04529edbf4b07b1780fc99185f696c25f215ff3`) into a full multi-platform research platform comprising a React + Vite web application, a native Kotlin + Jetpack Compose Android app, a shared Python Flask ML inference API, Firebase Auth + Cloud Firestore, and private Supabase PDF report storage.

All original pretrained `.pkl` models, datasets (`standardized_df.pkl`), and 212 engineered Ablation C features remain unmodified inside `original_source/`.

---

## 2. Major Features

- **Shared Python Flask ML API** loading all 7 original pretrained Ablation C models with exact 212-feature reconstruction (`AblationCFeatureBuilder`).
- **Three Server-Enforced Access Tiers (`QuotaService`):** Guest Explorer (`2/day` predictions, LightGBM + dataset presets only), Free Researcher (`50/day`, all 7 models, custom formulations, history, 5 PDFs/day), and configurable Research Pro quotas (billing disabled).
- **Interactive Release Analytics & Comparisons:** Multi-model curve overlays, Raw / Clipped `[0, 1]` / `%` projections, Experimental vs Predicted comparison against dataset formulations, and formulation benchmarking (`/api/compare`).
- **Private Cloud Reports:** Client-generated PDF reports proxied through Flask (`15 MB` limit, `%PDF-` signature validation, 64 KB streaming) to private Supabase Storage (`polydrug-reports`) with atomic Firestore metadata cleanup.

---

## 3. Web Application Features (`web/`)

- React 19 + Vite 6 + Tailwind CSS + Recharts + Firebase SDK (`v11.6.0`).
- **14 Screens / Routes:** Landing (`MolecularHeroCanvas`), Login & Registration (Email/Password, Google Popup/Redirect with `Remember Me`, Password Reset), Studio Dashboard, Drug Management, Polymer Management, 5-Step Guided Prediction Wizard, Results, Experimental vs Predicted Visualization, Formulation Comparison, History, PDF Reports, User Profile, and Admin Dashboard.
- Persistent **Dark / Light / System** theme (`ThemeContext.jsx`) with pre-paint anti-flash script and `prefers-reduced-motion` support.
- Route-level lazy splitting (`2302` modules bundled cleanly).

---

## 4. Native Android Application Features (`android/`)

- Built natively in **Kotlin + Jetpack Compose + Material Design 3 + Retrofit 2 + OkHttp + Firebase Auth + Firestore** (`com.polydrugai.app`, `versionName 2.0.0`, `minSdk 24`, `targetSdk 34`). No Capacitor/Cordova/WebView wrappers.
- Native Google Sign-In via **Android Credential Manager** (`FirebaseRepository.signInWithGoogleIdToken`) and Email/Password auth.
- Complete 21-descriptor formulation editor (`NumericInput` rejecting `NaN`/`Infinity`), multi-model overlays, `ReleaseCurveCanvas` with `dp.toPx()` scaling & crosshair tooltips, history search/delete, and native PDF generation + `FileProvider` open/share intents.
- *Build Status:* Debug APK (`app-debug.apk`, `21.25 MB`) and 10 JVM unit tests pass; **signed release APK/AAB is NOT yet built** (no keystore configured).

---

## 5. Flask ML Backend (`backend/`)

- WSGI production entrypoint ([wsgi.py](file:///D:/New%20Folder/PolyDrugAI/backend/wsgi.py)) for Gunicorn on Render, and CLI entrypoint ([app.py](file:///D:/New%20Folder/PolyDrugAI/backend/app.py)) on port `5000`.
- Endpoints: `/api/health`, `/api/models`, `/api/access/quota`, `/api/reference/datasets`, `/api/reference/formulations/<id>`, `/api/predict`, `/api/compare`, `/api/admin/status`, and `/api/reports/*`.
- Strict request validation (finite-number checks, JSON `parse_constant` rejection of `NaN`/`Infinity`, `Content-Type` enforcement, `Time > 1.0` day guard, physical bounds on `KP_*`, `Weibull_*`, `Drug_Loading_Capacity`, `Drug_Encapsulation_Efficiency`, `Surfactant_Percent`).

---

## 6. Seven Supported ML Models (Ablation C)

| Model | Algorithm | Reported Hold-out MAE | Reported Hold-out RMSE | Notes |
|---|---|---|---|---|
| **LightGBM** *(Default)* | LightGBM Regressor (`1741` trees) | `0.129` | `0.201` | Default predictor per upstream `MODEL_CARD.md` |
| **RandomForest** | Random Forest Regressor (`147` trees) | `0.133` | `0.199` | Lowest reported hold-out RMSE |
| **CatBoost** | CatBoost Regressor (`1862` iters, MAE loss) | `0.134` | `0.206` | Raw outputs can slightly exceed `[0, 1]` |
| **XGBoost** | XGBoost Regressor | `0.159` | `0.208` | Gradient boosted trees |
| **DecisionTree** | CART Regressor (`max_depth=39`) | `0.161` | `0.248` | Step-wise piecewise output |
| **NeuralNetwork** | `StandardScaler` + MLP (`128,128,64`) | `0.163` | `0.233` | Can extrapolate `> 1.0` beyond ~75d |
| **LogisticRegression_TTR** | `TransformedTargetRegressor` (logit/inv_logit) | `0.271` | `0.328` | Linear model in logit space |

*Metrics above are strictly copied from upstream `MODEL_CARD.md`.*

---

## 7. Firebase Authentication & Cloud Firestore

- Email/Password authentication, Password Reset, and Google Sign-In unified under Firebase project `polydrugai`.
- Firestore collections (`users`, `drugs`, `polymers`, `formulations`, `predictions`, `reports`) secured by [firestore.rules](file:///D:/New%20Folder/PolyDrugAI/firebase/firestore.rules) with strict owner-only isolation, `isOwnerUidImmutable()` on updates, `role: 'researcher'` enforcement on signup, and dual-verified Admin checks (`request.auth.token` claims + `users/{uid}.role`).

---

## 8. Supabase Private PDF Report Storage

- Private bucket `polydrug-reports` (`15 MB` max, `application/pdf` only) accessed **exclusively server-side** by Flask using `SUPABASE_SECRET_KEY`.
- Strict `{uid}/{report_id}.pdf` path structure, Firebase ID token authentication on every route, path-traversal protection, and atomic Firestore rollback if metadata creation fails.

---

## 9. Security Improvements

- Removed accidentally committed `SUPABASE_SECRET_KEY` from pre-release local commit history (`6692e90`) and replaced [backend/.env.example](file:///D:/New%20Folder/PolyDrugAI/backend/.env.example) line 11 with a safe placeholder; zero secrets in `4e978f5`.
- Fixed Firestore `ownerUid` reassignment vulnerabilities across all 5 user collections.
- Standardized fail-closed Admin verification across Flask, Firestore, and React.
- Added `1 MB` JSON caps, `16 MB` upload limits, `64 KB` streaming PDF validation, and process-local sliding-window rate limiting (`429` + `Retry-After`).

---

## 10. Testing & Verification Results

### Verified Locally (After Final Code Edits)
- **Backend `pytest` suite (`tests/`):** **29 passed, 0 failed, 0 skipped** (`8.48s`) — includes 7-model numerical parity (`rtol=1e-6`), API validation, security Sprint 1 tests (5), Supabase reports security/mock tests (7), and scientific quota tests (3).
- **React Production Build (`npm.cmd run build`):** **Passed** (`2302` modules bundled, `9.71s`, zero secrets/localhost in `web/dist/`).
- **Android Unit Tests (`PolyDrugValidationTest` via Gradle `8.4`):** **10 passed, 0 failed, 0 skipped** (`0.623s`).
- **Android Debug Build:** `assembleDebug` succeeded (`app-debug.apk`); signed release build skipped (missing keystore).
- **Live Local Supabase Bucket Check:** Verified private `polydrug-reports` (`public=False`) via Flask reading local `backend/.env`.

### Not Executed / Pending Live Verification
- **Appium, Load, and Selenium E2E Suites:** Antigravity runtime artifact files (`appium-test-report`, `load-test-report`, `selenium-test-report`) could not be recovered locally and were **not** fabricated.
- **Live Browser Google Sign-In & Production Deployment Sync:** Awaiting redeployment of `4e978f5` to Render and Netlify and Android SHA-1 / Web Client ID configuration in Firebase Console.

---

## 11. Deployment Information

- **Web Frontend:** Netlify (`https://polydrugai.netlify.app`), Root directory `web/`, build `npm run build`, publish `dist`. Requires all 7 `VITE_FIREBASE_*` keys and `VITE_API_BASE_URL` in Netlify Site Settings.
- **ML Backend:** Render (`https://polydrug-ai-backend.onrender.com`), Gunicorn `backend.wsgi:app`. Requires `FIREBASE_PROJECT_ID`, `ALLOWED_ORIGINS`, `SUPABASE_URL`, `SUPABASE_BUCKET`, `SUPABASE_SECRET_KEY`, and `POLYDRUG_GUEST_SECRET`.
- **Database & Auth:** Firebase (`polydrugai`) — deploy `firebase/firestore.rules` & `firebase/firestore.indexes.json`.
- **Private Storage:** Supabase (`oiswayqphopjvybxfhry`) — private bucket `polydrug-reports`.

---

## 12. Installation Instructions

1. **Backend:** `python -m venv .venv`, `pip install -r backend/requirements.txt`, copy `backend/.env.example` to `backend/.env` and set `SUPABASE_SECRET_KEY`, then run `.\.venv\Scripts\python.exe backend\app.py`.
2. **Web:** `cd web`, `npm install`, copy `web/.env.example` to `web/.env` with Firebase keys & backend URL, then run `npm run dev` (or `npm run build`).
3. **Android:** Open `android/` in Android Studio (JDK 17, SDK 34), place `google-services.json` in `android/app/`, configure `POLYDRUG_API_URL` if needed, and run Gradle tests (`gradle testDebugUnitTest`).

See [documentation/INSTALLATION.md](../INSTALLATION.md) for complete instructions.

---

## 13. Known Limitations & Scientific Disclaimers

- **NOT Clinically Validated:** PolyDrug AI is an academic/exploratory research interface built on pre-existing *in vitro* PLGA microparticle data. It does **not** prove therapeutic efficacy, clinical safety, *in vivo* pharmacokinetics, or regulatory suitability.
- **Strict Polymer & Time Domain:** Models apply only to **PLGA microparticles** (`LA:GA` ~`1.0` [50:50] to `5.67` [85:15]) and **Time > 1.0 day** (initial burst `t <= 1.0d` is excluded).
- **Upstream Model Artifacts:**
  - `Formulation_Index` identifier leakage exists in upstream features (`17/212` features).
  - Pre-fitted Korsmeyer–Peppas and Weibull parameters are required inputs (`80.4%` KP / `61.7%` Weibull marked fit-failed in upstream dataset).
  - Models do not enforce `[0, 1]` bounds or monotonicity (raw outputs and warnings are always preserved).
  - Native SHAP explanations and prediction uncertainty intervals are **not supported** (`shap_supported: false`, `uncertainty_estimation_supported: false`).
- **Redistribution Notice:** Upstream `original_source/` contains **no `LICENSE` file**; pretrained `.pkl` models and `standardized_df.pkl` are excluded from release binary bundles.
