# PolyDrug AI — Production Quality Audit Report

**Audit Date:** 2026-12-13
**Live Frontend Audited:** `https://polydrugai.netlify.app/`
**Live Backend Audited:** `https://polydrug-ai-backend.onrender.com`
**Local Project Audited:** `D:\New Folder\PolyDrugAI`
**Mode:** Strictly Read-Only Audit (no source code, Firebase rules, `original_source/`, `original-repo/`, `.pkl` models, or datasets were altered)

---

## Executive Summary & Test Execution Record

PolyDrug AI successfully preserves the seven `Pharmaceutical-ML-lab` Ablation C PLGA models (`LightGBM`, `RandomForest`, `CatBoost`, `XGBoost`, `DecisionTree`, `NeuralNetwork`, `LogisticRegression_TTR`), the 212-feature pipeline, and core `Time > 1.0 day` constraints on the live Render backend. Local backend parity and API tests pass (`20 passed`), and the Netlify deployment successfully connects to `https://polydrug-ai-backend.onrender.com` with matching `Access-Control-Allow-Origin: https://polydrugai.netlify.app`.

However, **four P0 blockers** prevent production readiness across authentication, security, and runtime reliability:
1. **Live Netlify bundle (`index-DPxaDKey.js`) was built with empty `VITE_FIREBASE_*` environment variables** (`isFirebaseConfigured === false`), disabling Firebase Auth, Firestore persistence, route protection, and private Supabase PDF uploads on the live website.
2. **Firebase Admin Role Split-Brain:** Flask verifies admin privileges via JWT custom claims (`role`/`admin`), whereas the frontend, `firestore.rules`, and `AdminDashboardPage` store roles in Firestore `users/{uid}.role`.
3. **`firestore.rules` `ownerUid` Reassignment Hole:** Authenticated users can update `ownerUid` on existing `drugs`, `polymers`, `formulations`, `predictions`, and `reports` documents to another user's UID.
4. **Unbounded File Buffering (`MAX_CONTENT_LENGTH` unset):** Flask buffers entire uploads into RAM before enforcing the 15 MB PDF limit on a 512 MB Render free-tier dyno (~208 MB RSS at idle).

### Verification & Test Execution Ledger

| Check / Suite | Status | Scope & Observed Result |
|---|---|---|
| Backend `pytest` suite (`D:\New Folder\PolyDrugAI\.venv\Scripts\python.exe -m pytest PolyDrugAI\tests -v`) | **Passed (20/20 in 14.81s)** | `test_api.py` (6), `test_ml_parity.py` (8 — all 7 models + 212-feature schema), `test_supabase_reports.py` (6 — mocked Firebase/Supabase adapters). |
| Live Render `GET /api/health` (`Origin: https://polydrugai.netlify.app`) | **Passed** | HTTP `200`, `Access-Control-Allow-Origin: https://polydrugai.netlify.app`, `models_loaded: 7 / 7`. |
| Live Render `GET /api/models` | **Passed** | HTTP `200`, returned all 7 models, `MODEL_CARD.md` MAE/RMSE values, and upstream `Pharmaceutical-ML-lab` attribution (`e04529edbf4b07b1780fc99185f696c25f215ff3`). |
| Live Render `POST /api/predict` (valid `Slow` `#264` & `Medium` `#107` presets) | **Passed (all 7 models)** | All 7 models returned valid predictions for `time_points: [2, 7, 14, 28]`; validation rejected `Time <= 1.0` (`400`) and unknown string model (`404`). |
| Live Render `POST /api/predict` (`{"model_name": ["LightGBM"]}`) | **Failed (Bug Confirmed)** | Returned HTTP `500` (`{"error":"inference_error","message":"unhashable type: 'list'"}`) instead of HTTP `400`. |
| Live Render `GET /api/reference/datasets` | **Partial Fail (Bug Confirmed)** | Returned `94` drugs and polymers, but `LA_GA = 3.0` records output label `"PLGA (150:50, ...)"` instead of `75:25`. |
| Live Render unauthenticated `/api/reports*` endpoints | **Passed** | `GET /api/reports`, `GET /api/reports/storage-status`, `POST /api/reports/upload`, `GET /api/reports/test123/download`, `DELETE /api/reports/test123` all returned HTTP `401`. |
| Live Netlify HTTP & Bundle Inspection (`https://polydrugai.netlify.app/`) | **Failed (P0 Env Bug Confirmed)** | `/` -> HTTP `200`, `/dashboard` SPA rewrite -> HTTP `200`; `index-DPxaDKey.js` contains `polydrug-ai-backend.onrender.com` and zero `127.0.0.1:5000`, **but `firebaseConfig` has all empty strings (`""`)**. |
| Live Chrome DevTools Browser Audit (`chrome_devtools` MCP) | **Could Not Execute** | `list_pages` failed (`ENOENT: DevToolsActivePort` missing; Chrome remote debugging not enabled on host). Interactive UI flows, Firebase Auth login, Firestore reads/writes, and live Supabase upload/download from browser require manual verification. |
| Live Authenticated E2E Firebase + Supabase Flow | **Could Not Execute** | No test account credentials provided during read-only audit (`test_supabase_reports.py` covers backend logic using mocks). |
| Android Gradle Build & Unit Tests (`PolyDrugValidationTest.kt`) | **Could Not Execute** | Neither `D:\New Folder\PolyDrugAI\android\gradlew.bat` nor system `gradle` binary was available in the environment; Android codebase audited statically. |

---

## 1. Confirmed Bugs

### BUG-01: Live Netlify Deployment Has Empty Firebase Configuration (`isFirebaseConfigured === false`)
- **Affected File / Component:** Deployed bundle `https://polydrugai.netlify.app/assets/index-DPxaDKey.js`; [web/src/services/firebase.js](file:///D:/New%20Folder/PolyDrugAI/web/src/services/firebase.js#L5-L17); [web/src/App.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/App.jsx#L30-L33).
- **Reproduction Steps:**
  1. Fetch `https://polydrugai.netlify.app/assets/index-DPxaDKey.js`.
  2. Inspect the compiled `firebaseConfig` object (`measurementId`).
- **Expected Behavior:** The 7 `VITE_FIREBASE_*` keys for Firebase project `polydrugai` should be injected at Netlify build time so `isFirebaseConfigured` is `true` and `ProtectedRoute` enforces login.
- **Actual Behavior:** Compiled JS contains `const o1={apiKey:"",authDomain:"",projectId:"",storageBucket:"",messagingSenderId:"",appId:"",measurementId:""},so=!!(o1.apiKey&&o1.projectId&&o1.authDomain)`. Consequently `isFirebaseConfigured` evaluates to `false` in production: Login/Register/Profile mutations fail with configuration errors, Firestore persistence is disabled, private Supabase report uploads are blocked, and `ProtectedRoute` lets unauthenticated visitors directly into `/dashboard`, `/predict`, and `/admin`.
- **Severity:** **P0 (Critical)**
- **Recommended Fix:** Add all 7 `VITE_FIREBASE_*` environment variables (matching local `web/.env`) plus `VITE_API_BASE_URL=https://polydrug-ai-backend.onrender.com` in Netlify Site Settings -> Environment variables, add `polydrugai.netlify.app` to Firebase Authentication Authorized Domains, and trigger a fresh Netlify build.

### BUG-02: Non-String `model_name` / `additional_models` Causes HTTP 500 `TypeError`
- **Affected File / Component:** [backend/ml_engine/model_registry.py](file:///D:/New%20Folder/PolyDrugAI/backend/ml_engine/model_registry.py#L132-L134) (`ModelRegistry.has_model`), [backend/api/routes.py](file:///D:/New%20Folder/PolyDrugAI/backend/api/routes.py#L99-L100).
- **Reproduction Steps:**
  1. Send `POST https://polydrug-ai-backend.onrender.com/api/predict` with `{"model_name": ["LightGBM"], "formulation": {...}, "time_points": [2, 7]}`.
- **Expected Behavior:** HTTP `400` (`validation_error`) stating `model_name` and `additional_models` items must be strings.
- **Actual Behavior:** Verified live HTTP `500`: `{"error":"inference_error","message":"unhashable type: 'list'"}`.
- **Severity:** **P1 (High)**
- **Recommended Fix:** Enforce `isinstance(model_name, str)` in `ModelRegistry.has_model()` or `PredictionService.predict()` / `compare()` and raise `ValidationError` (400) for non-string values. Also guard empty string `""` explicitly instead of silently falling back to `LightGBM`.

### BUG-03: Optional `Formulation_Index: NaN` Accepted and Crashes `NeuralNetwork` with HTTP 500; `t_first`/`t_max` Silently Ignored
- **Affected File / Component:** [backend/services/prediction_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/prediction_service.py#L65-L96) (`validate_formulation`), [backend/ml_engine/feature_builder.py](file:///D:/New%20Folder/PolyDrugAI/backend/ml_engine/feature_builder.py#L59-L60).
- **Reproduction Steps:**
  1. Call `POST /api/predict` with `model_name: "NeuralNetwork"` and `"Formulation_Index": NaN` (or `"t_first": "invalid"`).
- **Expected Behavior:** Reject non-finite or non-numeric `Formulation_Index`, `t_first`, and `t_max` with HTTP `400`, and preserve valid `t_first`/`t_max` inputs instead of dropping them.
- **Actual Behavior:** `validate_formulation()` coerces `Formulation_Index` via `float(...)` without `math.isfinite` or `bool` guards (`NaN` crashes `MLPRegressor` with HTTP `500`: `Input X contains NaN`), while `t_first` and `t_max` are omitted from `cleaned` so `feature_builder.py` always falls back to defaults.
- **Severity:** **P1 (High)**
- **Recommended Fix:** Validate optional `Formulation_Index`, `t_first`, and `t_max` with `isinstance(..., bool)` and `math.isfinite()` checks, raising `ValidationError` on invalid input and forwarding valid `t_first`/`t_max` into `cleaned`.

### BUG-04: PLGA `LA_GA = 3.0` Copolymer Ratio Mislabeled as `"150:50"` Instead of `"75:25"`
- **Affected File / Component:** [backend/services/reference_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/reference_service.py#L116) (`ReferenceService.list_polymers`).
- **Reproduction Steps:**
  1. Request `GET https://polydrug-ai-backend.onrender.com/api/reference/datasets`.
  2. Inspect `polymers` entries with `"LA_GA": 3.0`.
- **Expected Behavior:** `LA_GA = 3.0` corresponds to `75:25` PLGA (`"PLGA (75:25, 20.0 kDa)"`), matching `reference_service.py:159`.
- **Actual Behavior:** Line 116 computes `f"{int(round(la_ga * 50))}:{50}"`, returning `"PLGA (150:50, 20.0 kDa)"`, `"PLGA (150:50, 9.5 kDa)"`, and `"PLGA (150:50, 97.5 kDa)"` in live responses.
- **Severity:** **P1 (High — Scientific Mislabeling)**
- **Recommended Fix:** Map `1.0 -> "50:50"`, `3.0 -> "75:25"`, or derive exact percentage ratio `(la_pct = round(100 * la_ga / (1 + la_ga)), ga_pct = 100 - la_pct)`.

### BUG-05: Uncoordinated Supabase Storage vs. Firestore Metadata Writes/Deletes Cause Orphan Files and Orphan Records
- **Affected File / Component:** [web/src/pages/ReportsPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/ReportsPage.jsx#L81-L100,L142-L145), [web/src/context/ResearchContext.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/context/ResearchContext.jsx#L195-L219), [android/.../MainViewModel.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/viewmodel/MainViewModel.kt#L289,L351-L368), [backend/services/supabase_storage_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/supabase_storage_service.py#L357-L373).
- **Reproduction Steps:**
  1. Upload a PDF report (`POST /api/reports/upload`) when Firestore write fails or exceeds the 4s (Web) / 8s (Android) `Promise.race` timeout.
  2. Alternatively, delete a report where the Supabase object was already deleted (`404`) or Firestore `deleteDoc` fails.
- **Expected Behavior:** Failed Firestore metadata write rolls back the Supabase upload (or surfaces partial failure and sync recovers metadata cleanly), and already-missing Supabase objects still clean up Firestore metadata.
- **Actual Behavior:** Supabase upload/delete and Firestore write/delete run independently, and client timeouts/errors are silently caught (`catch {}` on web, `runCatching` on Android), leaving orphan PDFs in Supabase or orphan metadata rows in Firestore. In `ReportsPage.jsx:143-144`, if `DELETE /api/reports/{id}` throws, `removeReportRecord` never executes. Additionally, Supabase's `DELETE /storage/v1/object/{bucket}` can return HTTP `200` with `[]` when missing, which `delete_report()` does not inspect.
- **Severity:** **P1 (High)**
- **Recommended Fix:** Roll back Supabase upload on metadata failure or provide server-verified metadata sync from `GET /api/reports` (preserving `predictionTitle` / `modelName` via Supabase object metadata or backend/Firestore reconciliation), treat `404`/empty deletion as safe-to-clean in Firestore, and surface Firestore write errors instead of silently discarding them.

### BUG-06: Stale User Data Retained Across Sign-Out / Account Switch (Web & Android)
- **Affected File / Component:** [web/src/context/ResearchContext.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/context/ResearchContext.jsx#L59-L89), [android/.../MainViewModel.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/viewmodel/MainViewModel.kt#L154-L158).
- **Reproduction Steps:**
  1. Sign in as Researcher A and create/view predictions, custom drugs, custom polymers, and PDF reports.
  2. Sign out (`handleLogout` / `signOut()`) without reloading the browser tab or restarting the Android app.
- **Expected Behavior:** `historyItems`, `activePrediction`, `customDrugs`, `customPolymers`, `savedReports`, and `draftFormulation` reset immediately when `user` becomes `null`.
- **Actual Behavior:** On Web, `ResearchContext`'s `useEffect([user])` simply returns early when `!user` without clearing prior arrays; if Researcher B signs in and Firestore read fails/is slow, Researcher A's items remain in state. On Android, `MainViewModel.signOut()` clears `currentProfile` and `reports` but leaves `history`, `latestPrediction`, `latestPredictionId`, and `latestCompare` populated.
- **Severity:** **P1 (High)**
- **Recommended Fix:** Clear all user-scoped state collections in both `ResearchContext` (when `!user`) and `MainViewModel.signOut()` / `register()`.

### BUG-07: Google Sign-In Is Not Implemented (Web or Android)
- **Affected File / Component:** [web/src/services/firebase.js](file:///D:/New%20Folder/PolyDrugAI/web/src/services/firebase.js), [web/src/context/AuthContext.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/context/AuthContext.jsx), [web/src/pages/LoginPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/LoginPage.jsx), [android/app/google-services.json](file:///D:/New%20Folder/PolyDrugAI/android/app/google-services.json#L15), [android/.../AuthScreens.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/screens/AuthScreens.kt).
- **Reproduction Steps:** Open `/login` on Web or Auth screen on Android.
- **Expected Behavior:** Only implemented auth flows should be claimed; if Google Sign-In is desired, `GoogleAuthProvider` / Credential Manager must be integrated.
- **Actual Behavior:** Neither Web nor Android imports `GoogleAuthProvider`, `signInWithPopup`, `signInWithRedirect`, or Android Google Identity SDKs, and `android/app/google-services.json` has `"oauth_client": []`. Only Email/Password auth exists.
- **Severity:** **P2 (Medium / Feature Gap)**
- **Recommended Fix:** Either keep Email/Password-only documentation accurate or explicitly implement `GoogleAuthProvider` (Web) and Credential Manager + SHA-1 OAuth client registration (Android).

### BUG-08: Non-Functional "Remember me" Checkbox on Web Login Page
- **Affected File / Component:** [web/src/pages/LoginPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/LoginPage.jsx#L13,L22,L105-L113), [web/src/context/AuthContext.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/context/AuthContext.jsx#L61-L73).
- **Reproduction Steps:** Uncheck "Remember me" on `/login` and submit Email/Password credentials.
- **Expected Behavior:** Unchecking "Remember me" should call `setPersistence(auth, browserSessionPersistence)`.
- **Actual Behavior:** `rememberMe` state is never passed to `login()` and `AuthContext` never calls Firebase `setPersistence()`.
- **Severity:** **P2 (Medium)**
- **Recommended Fix:** Pass `rememberMe` to `login(email, password, rememberMe)` and configure `browserLocalPersistence` vs `browserSessionPersistence`.

### BUG-09: Stale `draftFormulation` Re-Applied on Re-Entering `/predict` & Duplicate Model Overlay Collision
- **Affected File / Component:** [web/src/pages/PredictionPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/PredictionPage.jsx#L100-L132,L248-L321), [web/src/pages/ResultsPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/ResultsPage.jsx#L49-L58,L120).
- **Reproduction Steps:**
  1. Click "Load" on a preset in `/dashboard` -> opens `/predict`.
  2. Click `Reset` in `/predict`, navigate to `/history`, and click back to `Prediction`.
  3. Also try toggling `LightGBM` in "Overlay Models" while `LightGBM` is the selected Primary ML Model.
- **Expected Behavior:** Navigating back after `Reset` preserves reset defaults; primary model cannot simultaneously be toggled as a redundant overlay.
- **Actual Behavior:** `handleReset()` does not clear `draftFormulation` in `ResearchContext`, so remounting `PredictionPage` re-applies the old `draftFormulation`. Meanwhile, `overlayModels` allows selecting the same model as `modelName` (backend skips `if m == primary_model`, causing UI selection mismatch).
- **Severity:** **P2 (Medium)**
- **Recommended Fix:** Clear `draftFormulation` (`setDraftFormulation(null)`) after consuming it in `PredictionPage` and disable/exclude the active `modelName` inside the overlay toggle list.

### BUG-10: `KeyError` Raw Quoted Error Strings Returned by Reference Lookup Endpoint
- **Affected File / Component:** [backend/api/routes.py](file:///D:/New%20Folder/PolyDrugAI/backend/api/routes.py#L67-L68), [backend/services/reference_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/reference_service.py#L134).
- **Reproduction Steps:** Call `GET /api/reference/formulations/999999` or `POST /api/predict` with unknown model `"FakeModel"`.
- **Expected Behavior:** Clean unquoted message string (`"Unknown model 'FakeModel'."`).
- **Actual Behavior:** `str(KeyError(...))` wraps the string in outer quotes, verified live: `{"error":"model_not_found","message":"\"Unknown model 'FakeModel'.\""}`.
- **Severity:** **P3 (Low)**
- **Recommended Fix:** Format `exc.args[0]` or avoid `KeyError.__str__` quoting in error handlers.

---

## 2. Potential Bugs Requiring Manual Verification

1. **Live Authenticated Browser Flow on Netlify (`https://polydrugai.netlify.app/`):**
   - Because Chrome DevTools remote debugging was unavailable (`DevToolsActivePort` missing) and live Netlify currently lacks `VITE_FIREBASE_*` env vars, the end-to-end browser path (**Register -> Login -> Firestore Profile -> Run Prediction -> Save History -> Generate PDF -> Upload to Supabase -> Download -> Delete -> Logout**) has not been verified interactively on the deployed domain.
2. **Firestore Composite Index Deployment & Empty Collection Loading Error Swallowing:**
   - [web/src/context/ResearchContext.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/context/ResearchContext.jsx#L84-L86) swallows all `loadUserCollections()` exceptions inside an empty `catch {}`. Once `VITE_FIREBASE_*` keys are restored on Netlify, verify in browser DevTools Network/Console that `predictions` and `reports` `where('ownerUid', '==', uid) + orderBy('createdAt', 'desc')` queries do not fail with `failed-precondition` or `permission-denied`.
3. **Render Free-Tier 30–60s Cold Start Timeout vs. Initial `Promise.all` Bootstrap:**
   - [web/src/context/ResearchContext.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/context/ResearchContext.jsx#L36-L51) fires `/api/health`, `/api/models`, and `/api/reference/datasets` concurrently on initial mount with no retry button if Render is asleep and wakes slowly, while [ReportsPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/ReportsPage.jsx#L79) uses a hard 30s XHR upload timeout that may abort uploads if Render spun down between requests.
4. **Unsorted `time_points` Plotting Behavior:**
   - Neither [PredictionService.validate_time_points](file:///D:/New%20Folder/PolyDrugAI/backend/services/prediction_service.py#L112-L142), [ResultsPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/ResultsPage.jsx#L49-L58), nor [ReleaseCurveCanvas.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/components/ReleaseCurveCanvas.kt#L88) sorts `time_points` ascending. Entering `28, 7, 14` will plot backwards zig-zag curves and may invalidate monotonic diff checks.

---

## 3. Critical Security Issues

### SEC-01: Split-Brain Admin Role Authorization (Firestore vs. Firebase Auth Custom Claims)
- **Affected Files:** [backend/services/firebase_auth_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/firebase_auth_service.py#L63-L64), [web/src/pages/AdminDashboardPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/AdminDashboardPage.jsx#L22-L27), [firebase/firestore.rules](file:///D:/New%20Folder/PolyDrugAI/firebase/firestore.rules#L13-L29).
- **Details:** `FirebaseTokenVerifier.verify_header()` checks `decoded.get("admin") is True or decoded.get("role") == "admin"` from Firebase JWT claims, whereas Firestore rules and `AdminDashboardPage.toggleRole()` store `role` inside Firestore `users/{uid}`. A researcher promoted to admin in `AdminDashboardPage` receives Firestore admin permissions (`isAdmin()`) while Flask rejects their `?ownerUid=<uid>` requests with HTTP `403` unless custom claims are synced separately via Firebase Admin SDK.
- **Severity:** **P0 (Critical)**
- **Recommended Fix:** Standardize on Firebase Auth custom claims (synced server-side using Firebase Admin SDK) or query Firestore `users/{uid}` server-side as a fallback, and guard `/admin` routes properly.

### SEC-02: Firestore `update` Rules Allow `ownerUid` Reassignment Across 5 Collections
- **Affected File:** [firebase/firestore.rules](file:///D:/New%20Folder/PolyDrugAI/firebase/firestore.rules#L37-L84) (`drugs`, `polymers`, `formulations`, `predictions`, `reports`).
- **Details:** `allow update` validates `resource.data.ownerUid == request.auth.uid || isAdmin()`, **without** enforcing `request.resource.data.ownerUid == resource.data.ownerUid`. Any authenticated researcher can create a record under their own `uid` and update `ownerUid` to another researcher's UID, injecting unverified entries into that user's `predictions`, `formulations`, or `reports` queries. For `reports/{reportId}`, `allow update` also omits all schema checks (`contentType`, `fileSize <= 15728640`, `storagePath`, `reportId`).
- **Severity:** **P0 (Critical)**
- **Recommended Fix:** Enforce `request.resource.data.ownerUid == resource.data.ownerUid` on `update` for non-admin users across all five collections. On `reports/{reportId}`, enforce `storagePath == request.auth.uid + '/' + request.resource.data.reportId + '.pdf'` on `create`, and restrict or disallow arbitrary client-side `update` mutations.

### SEC-03: Unbounded Request Payload Buffering (`MAX_CONTENT_LENGTH` Missing) & Zero Rate Limiting
- **Affected Files:** [backend/app.py](file:///D:/New%20Folder/PolyDrugAI/backend/app.py), [backend/config/settings.py](file:///D:/New%20Folder/PolyDrugAI/backend/config/settings.py), [backend/api/report_routes.py](file:///D:/New%20Folder/PolyDrugAI/backend/api/report_routes.py#L81), [backend/services/supabase_storage_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/supabase_storage_service.py#L138-L145).
- **Details:** `app.config["MAX_CONTENT_LENGTH"]` is unset and no rate limiter is installed. In `upload_report()`, `raw_bytes = uploaded.read()` loads the entire multipart body into memory before validating `size > 15 MB`. Similarly, `download_pdf()` loads `resp.content` completely into memory. A single oversized upload or burst can exhaust Render's 512 MB RAM ceiling.
- **Severity:** **P0 (Critical — Availability / DoS)**
- **Recommended Fix:** Set `app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024` (16 MB), stream-read uploads with a hard 15 MB byte counter, stream PDF downloads (`stream=True`), and add rate limiting (`Flask-Limiter`) per IP/UID.

### SEC-04: Empty `FIREBASE_PROJECT_ID` Audience Bypass Edge Case & Unchecked Token Revocation
- **Affected File:** [backend/services/firebase_auth_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/firebase_auth_service.py#L40-L57), [backend/config/settings.py](file:///D:/New%20Folder/PolyDrugAI/backend/config/settings.py#L60).
- **Details:** While `settings.py` currently defaults `FIREBASE_PROJECT_ID` to `"polydrugai"`, explicitly setting `FIREBASE_PROJECT_ID=""` in an environment passes `audience=""` to `id_token.verify_firebase_token()`, which skips audience verification and accepts tokens from *any* Firebase project. Additionally, `verify_firebase_token()` cannot check `check_revoked=True`, so revoked refresh/session ID tokens remain valid until expiry (~1 hour).
- **Severity:** **P1 (High)**
- **Recommended Fix:** Raise a startup error in `FirebaseTokenVerifier.__init__` if `not project_id.strip()`. Document stateless 1-hour expiry behavior or adopt Firebase Admin SDK `verify_id_token(..., check_revoked=True)` for high-sensitivity deletion endpoints.

### SEC-05: Unchecked Client-Side `/admin` Route Exposure & Unused `storage.rules` Drift
- **Affected Files:** [web/src/components/AppLayout.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/components/AppLayout.jsx#L35), [web/src/pages/AdminDashboardPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/AdminDashboardPage.jsx#L9-L50), [firebase/storage.rules](file:///D:/New%20Folder/PolyDrugAI/firebase/storage.rules#L7-L14).
- **Details:** `Admin Dashboard` appears in the navigation sidebar for every user regardless of role and renders the page shell rather than hiding/guarding it. In `firebase/storage.rules` (legacy rules if Firebase Storage is enabled), line 10 checks strict `< 15 MB` (`<=` everywhere else) and `isAdmin()` lacks an `exists(...)` guard before `.data.role`. Also `CORS` defaults to `"*"` in [backend/config/settings.py](file:///D:/New%20Folder/PolyDrugAI/backend/config/settings.py#L52) if `ALLOWED_ORIGINS` is ever omitted in production.
- **Severity:** **P2 (Medium)**
- **Recommended Fix:** Conditionally render `/admin` navigation and redirect non-admins cleanly, require explicit `ALLOWED_ORIGINS` in production mode, and add an `exists(...)` check to `storage.rules` if retained.

### Positive Security Controls Verified
- Supabase `SUPABASE_SECRET_KEY` is absent from `web/` and `android/` bundles and read strictly via backend environment variables (`os.getenv`).
- Private Supabase bucket `polydrug-reports` (`public = false`, RLS enabled) enforces `{uid}/{report_id}.pdf` with regex `[A-Za-z0-9_-]{4,64}`, `.pdf` extension check, `application/pdf` MIME check, `%PDF-` magic byte verification, and cross-user 403 enforcement (`_resolve_target_uid`).
- Firestore `users/{userId}` `create` forces `role == 'researcher'` and `update` locks `role` and `uid` against self-escalation.

---

## 4. UI/UX Improvements

1. **Misleading Offline / Cold-Start Banner ([AppLayout.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/components/AppLayout.jsx#L174-L178)):**
   - Displays `"Start PolyDrugAI/backend/app.py for live inference"` to production Netlify visitors whenever Render returns an error or is waking from sleep, and offers no "Retry Connection" button. Replace with a user-friendly status + Retry action.
2. **History Table Lacks Horizontal Scroll Wrapper on Mobile ([HistoryPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/HistoryPage.jsx#L45-L91)):**
   - Uses `<GlassCard className="overflow-hidden"><table>...` without `overflow-x-auto`, clipping columns (`Points`, `Actions`) on `< 640px` viewports. Also lacks a Delete action on history rows.
3. **Silent Truncation in Drug & Polymer Tables ([DrugManagementPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/DrugManagementPage.jsx#L191), [PolymerManagementPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/PolymerManagementPage.jsx#L144)):**
   - Both slice results at `.slice(0, 30)` with zero pagination or `"Showing 30 of N"` indicator (`94` drugs silently capped at 30). `PolymerManagementPage` also has no search input.
4. **Preset Comparison Missing Fixed-Axis / Y-Axis Readability ([ComparisonPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/ComparisonPage.jsx#L145,L168-L169)):**
   - Benchmarks bar chart hardcodes `domain={[0, 0.36]}` instead of dynamic ceiling; curve comparison Y-axis plots fraction `[0, 1]` while `ResultsPage` plots percentage `[0, 100]`, causing unit inconsistency across screens. Preset comparison also runs only 1 model across 3 presets and does not compare all 7 models side-by-side on one formulation unless configured manually in `PredictionPage`.
5. **Client-Side PDF Report Excludes Visual Release Chart ([pdfReport.js](file:///D:/New%20Folder/PolyDrugAI/web/src/utils/pdfReport.js)):**
   - Exported PDFs contain parameter and trajectory tables, attribution, and warnings, without embedding the release curve plot (`html2canvas` is installed in `web/package.json` and bundled in `dist/assets/html2canvas.esm-*.js`, yet unused by `pdfReport.js`!).
6. **Accessibility & Keyboard Focus:**
   - Icon-only buttons (mobile hamburger menu/close in [AppLayout.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/components/AppLayout.jsx#L63-L68,L125-L130), password eye toggle in [LoginPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/LoginPage.jsx#L94-L100), delete icons in Drug/Polymer pages) lack `aria-label` attributes, and many buttons lack visible `focus-visible:ring-2` styles in the dark navy theme.
7. **Form Validation Feedback:**
   - In [PredictionPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/PredictionPage.jsx#L143-L151), invalid non-numeric time tokens (`2, abc, 10`) are silently dropped instead of warning the researcher, and `ProfilePage.jsx` shows no error banner if `updateUserProfile` fails.

---

## 5. Scientific Accuracy Issues

1. **`LA_GA = 3.0` Labeled as `"PLGA (150:50)"` ([reference_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/reference_service.py#L116)):**
   - Scientifically invalid copolymer stoichiometry returned live by `/api/reference/datasets`; `LA:GA = 3.0` is `75:25`.
2. **Overlay Model Warnings Omitted ([prediction_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/prediction_service.py#L171-L205)):**
   - Empirically verified live on `POST /api/predict`: `CatBoost` + `NeuralNetwork` overlay on OOD inputs produced `NeuralNetwork` raw release `1.969466` (`196.9%` at 150 days), yet `warnings[]` only reported `CatBoost`'s exceedance (`max=1.1182`) and did not warn about `NeuralNetwork` or non-monotonic overlay curves (e.g., `LogisticRegression_TTR` decreasing `0.5466 -> 0.5453`).
3. **Physical Bound Gaps in API Validation ([prediction_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/prediction_service.py#L65-L96), [settings.py](file:///D:/New%20Folder/PolyDrugAI/backend/config/settings.py#L28-L42,L86-L90)):**
   - `KP_n` and `Weibull_beta` accept negative numbers (`-0.5`, `-1.0`) with HTTP `200`; `KP_r2` and `Weibull_r2` accept values `> 1.0` (`5.0`); `Surfactant_Percent` accepts values `> 100.0` (`150.0`).
4. **Validated Scientific Scope & Limitations Confirmed Accurate:**
   - All 7 models, 212 engineered features (`selected_features.json`), `standardized_df.pkl` stats (`347` formulations, `4,410` rows at `Time > 1.0d`, `94` drug descriptor tuples, `LA_GA` `[1.0, 5.67]`), upstream hold-out MAE/RMSE metrics (`LightGBM` `0.129 / 0.201` through `LogisticRegression_TTR` `0.271 / 0.328`), and `Pharmaceutical-ML-lab` attribution (`e04529edbf4b07b1780fc99185f696c25f215ff3`) accurately match `original_source/`.
   - Both `ResultsPage.jsx` and backend explicitly disclose `shap_supported: false` and `uncertainty_estimation_supported: false` without fabricating metrics.
   - Note: `original_source/MODEL_CARD.md:40` lists "melting temperature" under Drug inputs, which does not exist in `standardized_df.pkl` or the 212 selected features (correctly omitted in PolyDrug AI).

---

## 6. Performance Improvements

1. **Monolithic Frontend Bundle (`1.68 MB` Single JS Chunk):**
   - `https://polydrugai.netlify.app/assets/index-DPxaDKey.js` is `1,680,049` bytes (`471 KB` gzipped locally), eagerly bundling Recharts, jsPDF, Firebase SDK, and all 14 pages in [web/src/App.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/App.jsx#L6-L19). Also note `html2canvas` (`202 KB`) and `dompurify` (`22 KB`) are pulled into `dist/assets/` via `jsPDF` even though `html2canvas` is not called. Switching routes to `React.lazy` + `Suspense` and adding Vite `manualChunks` will significantly improve First Contentful Paint.
2. **Render Free-Tier Memory Headroom (~208 MB RSS / 512 MB Limit) & Cold Start (`~3.7s` local import/load):**
   - Eagerly loading all 7 `.pkl` models (`24.73 MB` on disk, dominated by `RandomForest_model.pkl` at `15.76 MB`) consumes **207.93 MB Working Set** (`624.69 MB` commit) at startup before any traffic or concurrent PDF uploads/downloads (`--threads 4`). Removing `pytest==9.2.0` from [backend/requirements.txt](file:///D:/New%20Folder/PolyDrugAI/backend/requirements.txt#L14) also reduces image bloat.
3. **Uncached Reference Aggregations & Uncached Google Auth Cert Fetches:**
   - [ReferenceService](file:///D:/New%20Folder/PolyDrugAI/backend/services/reference_service.py#L69-L177) recomputes `groupby` / `iterrows` on every `GET /api/reference/datasets` call, and API responses lack `Cache-Control` / `ETag` headers.
   - [FirebaseTokenVerifier](file:///D:/New%20Folder/PolyDrugAI/backend/services/firebase_auth_service.py#L41) uses an uncached `google_requests.Request()` adapter, incurring an outbound HTTPS request to Google's x509 certificate endpoint (with 120s default timeout) on every `/api/reports/*` request. Wrapping it with a cached session reduces auth latency significantly.
4. **Duplicate Initial Backend Load Risk on Dashboard:**
   - When `VITE_API_BASE_URL` or Render cold-starts, initial page load waits sequentially for `/api/reference/datasets` before `DashboardPage` triggers a live `/api/predict` preview call (`Medium` preset). Pre-caching/combining overview preview or adding loading skeletons avoids layout shift.

---

## 7. Mobile Android Issues (`D:\New Folder\PolyDrugAI\android`)

1. **P0 — Default Base URL Points to Emulator `10.0.2.2:5000`, Not Render Production:**
   - [android/app/build.gradle.kts](file:///D:/New%20Folder/PolyDrugAI/android/app/build.gradle.kts#L26-L27) defaults `DEFAULT_API_BASE_URL` to `"http://10.0.2.2:5000"` unless built with `-PPOLYDRUG_API_URL=https://polydrug-ai-backend.onrender.com`, and runtime edits in [CatalogAndHistoryScreen.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/screens/CatalogAndHistoryScreen.kt#L60-L79) are not persisted across restarts.
2. **P1 — Downloaded PDFs Saved Only to Private Internal `filesDir` with No Viewer / Export Flow:**
   - [MainViewModel.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/viewmodel/MainViewModel.kt#L336-L342) writes downloaded PDFs to `appContext.filesDir` and displays the raw internal path string; there is no `MediaStore`/`Downloads` export, no `FileProvider` in `AndroidManifest.xml`, and no Intent to open or share the PDF. Upload progress (`0.2f -> 0.55f -> 0.85f -> 1.0f`) is stepped rather than streaming bytes.
3. **P1 — `NumericInput` Editing & `NaN`/`Infinity` Validation Defect:**
   - [PredictionScreen.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/screens/PredictionScreen.kt#L217-L238) binds `Double.toString()` directly and ignores edits where `toDoubleOrNull() == null`, preventing clearing fields or typing decimals (`"."`), while accepting `"NaN"`/`"Infinity"`. Time parser (`MainViewModel.kt:161-169`) silently discards `<= 1.0` and `"NaN"` values without error feedback and accepts `"Infinity"`.
4. **P1 — Cold-Start Always Routes to `"auth"` & Missing 7 Input Fields:**
   - [MainActivity.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/MainActivity.kt#L93) hardcodes `startDestination = "auth"` instead of skipping to `"dashboard"` when `FirebaseAuth.currentUser != null`.
   - [PredictionScreen.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/screens/PredictionScreen.kt#L104-L202) omits 7 of the 21 `FormulationPayload` inputs (`Initial_Drug_to_Polymer_Ratio`, `KP_r2`, `KP_k_se`, `KP_n_se`, `Weibull_r2`, `Weibull_alpha_se`, `Weibull_beta_se`).
5. **P2 — Release Curve Chart & Navigation Defects:**
   - [ReleaseCurveCanvas.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/components/ReleaseCurveCanvas.kt#L44-L124) lacks axis labels/tick values, uses raw pixel sizes instead of `dp.toPx()`, does not sort points by `timeDays`, has no touch tooltip, and repeats colors after 3 series.
   - [MainActivity.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/MainActivity.kt#L107-L110) navigates to `"results"` after preset comparison, but [ResultsAndComparisonScreen.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/screens/ResultsAndComparisonScreen.kt#L41) defaults `activeTab` to `"profile"`, landing on the wrong tab; bottom navigation also lacks `popUpTo`/`saveState` and screens use `remember` instead of `rememberSaveable`.
   - `MainViewModel` hardcodes overlay models (`RandomForest`, `CatBoost`), lacks prediction deletion, interactive history-item drilldown, Drug/Polymer CRUD/search/apply, Profile editing, Admin screen, Forgot Password, and Google Sign-In.
6. **P2 — Android Security & Build Gaps:**
   - [AndroidManifest.xml](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/AndroidManifest.xml#L7) sets `android:allowBackup="true"` with no backup exclusion for private PDFs cached in `filesDir`.
   - [RetrofitClient.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/data/remote/RetrofitClient.kt#L84-L86) enables `HttpLoggingInterceptor.Level.BASIC` unconditionally in release builds and triggers a redundant client rebuild on startup due to trailing-slash mismatch.
   - [app/build.gradle.kts](file:///D:/New%20Folder/PolyDrugAI/android/app/build.gradle.kts#L31-L38) leaves `isMinifyEnabled = false`, `proguard-rules.pro` empty, and `gradlew.bat` missing from `android/` (and `PolyDrugValidationTest.kt` has only 5 data-class/fallback tests, zero ViewModel/Retrofit/UI coverage).

---

## 8. Prioritized Remediation Roadmap (P0 / P1 / P2 / P3)

| Priority | Action Item | Owner / Target Files |
|---|---|---|
| **P0** | Configure all 7 `VITE_FIREBASE_*` + `VITE_API_BASE_URL` env vars in Netlify, add `polydrugai.netlify.app` to Firebase Authorized Domains, and redeploy Web. | Netlify Site Settings & Firebase Console |
| **P0** | Fix `firestore.rules` `update` rules to lock `ownerUid` immutability across all 5 collections and tighten `reports/{reportId}` `storagePath`/schema rules. | [firebase/firestore.rules](file:///D:/New%20Folder/PolyDrugAI/firebase/firestore.rules) |
| **P0** | Unify admin authorization between Firebase Auth custom claims and Firestore `users/{uid}.role` (and ensure non-empty `FIREBASE_PROJECT_ID` startup check). | [backend/services/firebase_auth_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/firebase_auth_service.py), [AdminDashboardPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/AdminDashboardPage.jsx) |
| **P0** | Add `MAX_CONTENT_LENGTH`, streaming 15 MB upload size enforcement, streaming download, and API rate limiting (`Flask-Limiter`). | [backend/app.py](file:///D:/New%20Folder/PolyDrugAI/backend/app.py), [backend/api/report_routes.py](file:///D:/New%20Folder/PolyDrugAI/backend/api/report_routes.py), [supabase_storage_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/supabase_storage_service.py) |
| **P0** | Configure production Render API URL (`-PPOLYDRUG_API_URL` or default) + DataStore persistence in Android, and bundle Gradle wrapper (`gradlew.bat`). | [android/app/build.gradle.kts](file:///D:/New%20Folder/PolyDrugAI/android/app/build.gradle.kts), `android/` |
| **P1** | Reject non-string `model_name`/`additional_models`, non-finite `Formulation_Index`, and physically invalid descriptor bounds (`KP_n`, `Weibull_beta`, `*_r2`, `Surfactant_Percent`) with HTTP `400`; forward `t_first`/`t_max`. | [model_registry.py](file:///D:/New%20Folder/PolyDrugAI/backend/ml_engine/model_registry.py), [prediction_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/prediction_service.py) |
| **P1** | Fix `LA_GA = 3.0` label from `"150:50"` to `"75:25"`, and emit `[0, 1]` / non-monotonicity warnings for `overlay_models`. | [reference_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/reference_service.py), [prediction_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/prediction_service.py) |
| **P1** | Reconcile Supabase Storage + Firestore metadata atomicity and clear user state cleanly on Web & Android sign-out/account switch. | [ReportsPage.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/pages/ReportsPage.jsx), [ResearchContext.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/context/ResearchContext.jsx), [MainViewModel.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/viewmodel/MainViewModel.kt) |
| **P1** | Fix Android `NumericInput` decimal editing & `NaN`/`Infinity` checks, expose the 7 hidden `FormulationPayload` inputs, skip `"auth"` when signed in, and add `FileProvider`/`Downloads` open flow for PDFs. | [PredictionScreen.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/screens/PredictionScreen.kt), [MainActivity.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/MainActivity.kt), [MainViewModel.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/viewmodel/MainViewModel.kt) |
| **P2** | Fix Web "Remember me" persistence, `draftFormulation` reset bug, `HistoryPage` mobile `overflow-x-auto` + delete, `Drug/Polymer` pagination + polymer search, cold-start Retry banner, and hide/guard `/admin` for non-admins. | `web/src/pages/*`, [AuthContext.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/context/AuthContext.jsx), [AppLayout.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/components/AppLayout.jsx) |
| **P2** | Add route code-splitting (`React.lazy`) in Web, cache static `ReferenceService` responses + Google x509 certs in Flask, and remove `pytest` from production `backend/requirements.txt`. | [web/src/App.jsx](file:///D:/New%20Folder/PolyDrugAI/web/src/App.jsx), [backend/services/firebase_auth_service.py](file:///D:/New%20Folder/PolyDrugAI/backend/services/firebase_auth_service.py), [backend/requirements.txt](file:///D:/New%20Folder/PolyDrugAI/backend/requirements.txt) |
| **P2** | Fix Android `ReleaseCurveCanvas` axes/dp sizing/sorting, preset comparison tab routing, `allowBackup="false"`, release ProGuard rules, and debug-only HTTP logging. | [ReleaseCurveCanvas.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/ui/components/ReleaseCurveCanvas.kt), [AndroidManifest.xml](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/AndroidManifest.xml), [RetrofitClient.kt](file:///D:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/data/remote/RetrofitClient.kt) |
| **P2 / P3** | Decide & document/implement Google Sign-In, embed release chart into PDF reports, add `aria-label`/focus styles, clean up `KeyError` quote formatting, and expand Android ViewModel/UI tests. | [pdfReport.js](file:///D:/New%20Folder/PolyDrugAI/web/src/utils/pdfReport.js), [routes.py](file:///D:/New%20Folder/PolyDrugAI/backend/api/routes.py), `android/app/src/test/` |

---

*End of Audit Report. Awaiting user approval before applying any code, Firebase rules, or UI changes.*
