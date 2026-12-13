# PolyDrug AI — Developer Guide

**Platform:** Intelligent Polymer–Drug Conjugate Analytics & Controlled Drug Release Prediction System
**Repository Root:** `D:\New Folder\PolyDrugAI`
**Original ML Attribution:** `Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI` (`e04529edbf4b07b1780fc99185f696c25f215ff3`)

---

## 1. Repository Layout

```text
PolyDrugAI/
├── original_source/       # Read-only Git submodule of Pharmaceutical-ML-lab repo
├── backend/               # Python 3.11 Flask ML + Quota + Report Proxy API
│   ├── app.py             # create_app(), CORS, 16MB/1MB size guards, rate limiter
│   ├── wsgi.py            # Production Gunicorn WSGI entrypoint
│   ├── config/settings.py # Env config, bounds, quota & rate limit defaults
│   ├── api/
│   │   ├── routes.py      # /api/health, /api/models, /api/access/quota, /api/predict, /api/compare, /api/admin/status
│   │   └── report_routes.py # /api/reports/* (Firebase Auth + Supabase Storage proxy)
│   ├── ml_engine/         # compat.py shim, feature_builder.py (212 features), model_registry.py (7 models)
│   └── services/          # prediction_service.py, reference_service.py, quota_service.py, firebase_auth_service.py, supabase_storage_service.py, rate_limiter.py
├── web/                   # React 19 + Vite 6 + Tailwind 4 + Recharts + jsPDF
├── android/               # Native Kotlin + Jetpack Compose + Retrofit + Credential Manager
├── firebase/              # firestore.rules, storage.rules, firestore.indexes.json, supabase_storage_policies.sql
├── tests/                 # Pytest API, ML parity, security, and quota suites
└── documentation/         # Engineering, security, owner, and scientific guides
```

---

## 2. React Web Architecture (`web/src/`)

- **Routing & Code Splitting (`App.jsx`):** Uses `React.lazy()` + `Suspense` for every workspace route so the initial bundle stays lean (`~280 KB` main chunk vs `1.68 MB` unsplit) and maps Vite `manualChunks` (`react_vendor`, `firebase_vendor`, `charts_vendor`, `pdf_vendor`) in `vite.config.js`.
  - `WorkspaceRoute` supports `allowGuest` (`/dashboard`, `/predict`, `/results`, `/visualize`) while locking cloud-backed pages (`/compare`, `/drugs`, `/polymers`, `/history`, `/reports`, `/profile`) to authenticated Firebase accounts. In `import.meta.env.PROD`, unconfigured Firebase fails closed to `/login`.
  - `AdminRoute` protects `/admin` with explicit `403` rendering for non-admins.
- **Contexts:**
  - `ThemeContext.jsx`: Persists `'dark' | 'light' | 'system'` in `localStorage` (`pd-theme`) paired with an inline pre-paint script in `web/index.html` to eliminate light/dark flash.
  - `AuthContext.jsx`: Handles Email/Password (`setPersistence`), `GoogleAuthProvider` (`signInWithPopup` + `signInWithRedirect` fallback), `sendPasswordResetEmail`, Guest Explorer mode, JWT `getIdTokenResult()` claims + Firestore `users/{uid}` role/tier parity, and clean `logout()`.
  - `ResearchContext.jsx`: Bootstraps `/api/health`, `/api/models`, `/api/reference/datasets`, syncs `/api/access/quota`, manages Firestore `predictions`/`drugs`/`polymers`/`reports`, enforces client-side rollback on `ReportsPage`, and **clears all user collections immediately on sign-out**.
- **Scientific UI Components (`web/src/components/scientific/`):**
  - `MolecularHeroCanvas.jsx`, `FormulationPropertyRadar.jsx`, `ReleaseCurveStudio.jsx`, `ModelIntelligencePanel.jsx`, `FormulationCarousel.jsx`, `ScientificGlassPanel.jsx`, `ScientificMetricCard.jsx`, `ThemeSelector.jsx`.
- **Example API Integration (`web/src/services/api.js`):**
  ```js
  const response = await apiClient.predict(
    {
      model_name: 'LightGBM',
      additional_models: ['RandomForest', 'CatBoost'],
      formulation: payload,
      time_points: [2, 5, 7, 14, 28],
    },
    { idToken }
  );
  ```

---

## 3. Flask Backend & ML Pipeline (`backend/`)

- **App Factory (`backend/app.py`):** Sets `MAX_CONTENT_LENGTH = 16 MB`, caps JSON bodies on `/api/predict` & `/api/compare` at `1 MB`, applies sliding-window rate limiting via `SlidingWindowRateLimiter`, and wires `ModelRegistry`, `AblationCFeatureBuilder`, `ReferenceService`, `PredictionService`, `QuotaService`, `FirebaseTokenVerifier`, and `SupabaseStorageService`.
- **ML Inference Flow:**
  1. `PredictionService.validate_formulation()` checks all 21 required descriptors, optional `Formulation_Index`/`t_first`/`t_max`, finite numbers (`not NaN/Inf/bool`), and scientific bounds (`KP_n > 0`, `Weibull_beta > 0`, `0 <= KP_r2 <= 1`, `Surfactant_Percent <= 100`).
  2. `validate_time_points()` enforces finite `Time > 1.0` day and sorts ascending.
  3. `AblationCFeatureBuilder.build_matrix()` transforms `Time` with the fitted cubic B-spline (`SplineTransformer` on `[1.0, 75.0]`), derives `Time_since_first_rel`, expands `poly__*` degree-2 interactions, and selects exact 212 columns matching `selected_features.json`.
  4. `ModelRegistry.predict()` executes any of the 7 frozen `.pkl` estimators and preserves **raw predictions** alongside clipped `[0, 1]` and percentage projections.
  5. `_collect_output_warnings()` checks both `primary_model` and **every** `overlay_models` entry for `[0, 1]` exceedance and non-monotonic decreases.
- **Auth & Quotas:**
  - `FirebaseTokenVerifier` validates RS256 Firebase ID tokens (failing startup if `FIREBASE_PROJECT_ID` is empty) and unifies admin/tier checks across JWT custom claims and Bearer-authenticated Firestore `users/{uid}` REST lookups.
  - `QuotaService` issues HMAC-signed `guest_token` + `polydrug_guest_sid` cookies and binds Guest Explorer (2/day, `LightGBM`, verified presets only) against both token and IP daily buckets so browser storage wipes cannot bypass quotas.
- **Private Supabase PDF Proxy (`report_routes.py`, `supabase_storage_service.py`):**
  - `validate_pdf_stream()` reads `64 KB` chunks, verifies `.pdf`, `application/pdf`, and `%PDF-` header on chunk 1, and aborts early at `> 15 MB` (`413`).
  - `download_pdf_stream()` streams upstream response chunks (`stream=True`) directly through Flask `stream_with_context` with `Cache-Control: private, no-store`.

---

## 4. Native Android Compose Architecture (`android/`)

- **Entry & Navigation (`MainActivity.kt`):** Cold-start restores signed-in Firebase sessions or Guest Explorer directly to `"dashboard"`, uses `popUpTo(startDestination)` + `saveState`/`restoreState` for bottom navigation, and binds `PolyDrugAITheme(viewModel.themePreference)` across Dark/Light/System palettes.
- **ViewModel (`MainViewModel.kt`):** Persists `apiBaseUrl`, `themePreference`, and `guestToken` in `SharedPreferences`; coordinates Retrofit calls, Firebase Auth (`signIn`, `signInWithGoogleIdToken`, `register`, `sendPasswordReset`, `signOut`), Firestore history/metadata sync, atomic PDF upload rollback, and `FileProvider` URIs for native `ACTION_VIEW` / `ACTION_SEND`.
- **UI & Canvas (`ui/screens/`, `ui/components/`):**
  - All 21 `FormulationPayload` descriptors exposed via buffered `NumericInput` (supports decimals, empty editing, and `NaN`/`Infinity` rejection).
  - `ReleaseCurveCanvas.kt` scales via `dp.toPx()`, draws Y-axis & X-axis labels with `TextMeasurer`, sorts time points ascending, toggles Raw vs Clipped, and supports tap crosshair inspection.

---

## 5. Local Development, Testing & Debugging

- **Backend:**
  ```powershell
  D:\New Folder\PolyDrugAI\.venv\Scripts\python.exe -m pytest D:\New Folder\PolyDrugAI\tests -v
  D:\New Folder\PolyDrugAI\.venv\Scripts\python.exe D:\New Folder\PolyDrugAI\backend\app.py
  ```
- **Web:**
  ```powershell
  cd "D:\New Folder\PolyDrugAI\web"
  npm.cmd run dev
  npm.cmd run build
  ```
- **Android:**
  ```powershell
  cd "D:\New Folder\PolyDrugAI\android"
  .\gradlew.bat testDebugUnitTest assembleDebug
  ```
