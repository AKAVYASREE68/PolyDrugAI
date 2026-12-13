# PolyDrug AI — Final Implementation Master Plan

**Project Root:** `D:\New Folder\PolyDrugAI`
**Live Website:** `https://polydrugai.netlify.app/`
**Live Backend:** `https://polydrug-ai-backend.onrender.com`
**Original Research Attribution:** `Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI` (`e04529edbf4b07b1780fc99185f696c25f215ff3`)

> **Licensing & Redistribution Notice:** The upstream repository contains **no `LICENSE` file**. `original_source/`, `original-repo/`, pretrained `.pkl` artifacts, and `standardized_df.pkl` must remain untouched. Public redistribution of third-party research weights/datasets requires explicit author/license verification before open-source/public binary distribution.

---

## 1. Existing Implementation & Sprint 1 Baseline

| Layer | Implemented Foundation | Verified Security Fixes (Sprint 1 Local) |
|---|---|---|
| **Web (`web/`)** | React 19, Vite 6, Tailwind CSS 4, Recharts 2, jsPDF, Firebase Web SDK | `netlify.toml` `SECRETS_SCAN_OMIT_KEYS`, trimmed `VITE_FIREBASE_*`, fail-closed `ProtectedRoute` in `PROD`, `AdminRoute`, `AuthContext` claims+Firestore role parity, `apiClient.getAdminStatus()` |
| **Backend (`backend/`)** | Flask 3.1, 7 Ablation C models (`LightGBM`, `RandomForest`, `CatBoost`, `XGBoost`, `DecisionTree`, `NeuralNetwork`, `LogisticRegression_TTR`), 212-feature `AblationCFeatureBuilder`, Supabase Storage HTTP client | `MAX_CONTENT_LENGTH` (16 MB), `MAX_JSON_REQUEST_BYTES` (1 MB), chunked streaming upload/download (`64 KB`), process-local `SlidingWindowRateLimiter` (`429` + `Retry-After`), `FIREBASE_PROJECT_ID` non-empty check, standardized JWT+Firestore admin RBAC, `GET /api/admin/status` |
| **Firebase (`firebase/`)** | Firestore `users`, `drugs`, `polymers`, `formulations`, `predictions`, `reports` + 3 composite indexes | Immutable `ownerUid` on `update` across all 5 collections, strict `storagePath` & schema rules on `reports`, standardized `isAdmin()` |
| **Android (`android/`)** | Kotlin, Jetpack Compose, Material 3, Retrofit/Gson, Firebase Auth & Firestore, custom `PdfReportGenerator` | Verified `com.polydrugai.app` `google-services.json`, `network_security_config.xml` localhost-only cleartext |

---

## 2. Remaining Work & Technical Dependencies

### A. Scientific Correctness & Backend API (Part 5)
1. Reject non-string `model_name` and `additional_models` entries with HTTP `400` instead of HTTP `500` (`model_registry.py` / `prediction_service.py`).
2. Reject `NaN`/`Inf`/boolean values in optional `Formulation_Index`, `t_first`, and `t_max` and propagate valid `t_first`/`t_max` into `cleaned` formulation dicts (`prediction_service.py`).
3. Enforce physical bounds on `KP_n > 0`, `Weibull_beta > 0`, `0 <= KP_r2 <= 1`, `0 <= Weibull_r2 <= 1`, `Surfactant_Percent <= 100`.
4. Fix `ReferenceService.list_polymers()` PLGA composition label for `LA_GA = 3.0` (`75:25`, currently erroneously `"150:50"`).
5. Preserve raw model predictions as canonical outputs; emit `[0, 1]` exceedance and non-monotonicity warnings for **all** `overlay_models` as well as `primary_model`; eliminate `KeyError` quote wrapping in `routes.py`.

### B. Access Tiers & Quotas: Guest Explorer, Free Researcher, Research Pro (Part 6)
1. **Server-Side Quota & Tier Service (`backend/services/quota_service.py`):**
   - **Guest Explorer:** Server-issued HMAC/signed anonymous quota cookie + IP/client-key tracking (2 predictions/day, `LightGBM` only, preset formulations only, no cloud history/PDF upload/custom formulations). Never enforced solely by browser `localStorage`.
   - **Free Researcher (`role: "researcher"`, `tier: "free"`):** All 7 ML models, custom formulations, model comparisons, up to 10 saved prediction records, limited PDF uploads (e.g., 5/month or configurable limit via env vars).
   - **Research Pro (`tier: "pro"` / `"admin"`):** Configurable higher quotas (`RESEARCH_PRO_DAILY_PREDICTIONS`, `RESEARCH_PRO_MAX_SAVED`, `RESEARCH_PRO_MAX_PDFS`) prepared in backend/Firestore config without payment processing.
2. Expose `GET /api/access/quota` and enforce quota headers (`X-Quota-Remaining`, `X-Quota-Limit`, `X-Access-Tier`) cleanly across `/api/predict`, `/api/compare`, and `/api/reports/upload`.

### C. Google Authentication (Part 7)
1. **Web:** `GoogleAuthProvider` (`signInWithPopup` with automatic `signInWithRedirect` fallback for popup-blocked environments) in `AuthContext.jsx`, `LoginPage.jsx`, and `RegisterPage.jsx`; auto-creates `users/{uid}` with `role: "researcher"`, `tier: "free"`; implements Forgot Password (`sendPasswordResetEmail`) and functional "Remember me" persistence (`setPersistence`).
2. **Android:** Add native Credential Manager (`androidx.credentials`) + Google Identity (`com.google.android.libraries.identity.googleid:googleid`) + `GoogleAuthProvider.getCredential(idToken, null)` in `FirebaseRepository.kt` & `AuthScreens.kt` (zero WebView/Capacitor; uses existing `com.polydrugai.app` Firebase project; note SHA-1 / OAuth client registration in `google-services.json` if Web Client ID is required at runtime).

### D. Theme System, Visual Redesign & Scientific Workspace (Parts 8–11, 13)
1. **Theme Context (`ThemeContext.jsx`):** Dark (obsidian/midnight navy + emerald/teal lighting + cyan/violet accents), Light (clean white/soft slate + accessible emerald/blue scientific charts), and System preference, persisted via `localStorage` with an early pre-render inline script in `index.html` to eliminate flash of wrong theme, plus `prefers-reduced-motion` support.
2. **Signature Redesign (Inspired by Qgen Scientific Language, Original PolyDrug AI Content):**
   - Reusable components: `MolecularHeroCanvas` (interactive PLGA + drug release environment with particle motion & zoom/rotation, reduced-motion static fallback, valid formulation descriptors only), `ScientificGlassPanel`, `FormulationPropertyRadar`, `ReleaseCurveStudio`, `ModelIntelligencePanel`, `FormulationCarousel`, `ScientificMetricCard`.
   - Signature Landing Page with top scientific navigation, central PLGA microparticle/molecular hero, left Drug/Polymer identity panel, right Physicochemical & 7-model intelligence panel, bottom sample experiment & formulation carousel.
   - Immersive Dashboard replacing repetitive boxes with hero overview, interactive curve preview, usage/quota status, and quick formulation exploration.
   - 5-Step Guided Prediction Wizard (1. Drug Properties -> 2. Polymer Properties -> 3. Formulation Parameters -> 4. Release Conditions -> 5. Review & Predict) with units, tooltips, sample loaders, validation, Guest vs Researcher gating, and post-prediction multi-model studio.
   - Full Workspace polish: Drug/Polymer search & pagination, Prediction History sort/filter/delete & CSV export, Experimental vs Predicted comparison, chart capture into PDF reports, Supabase + Firestore atomic reconciliation/rollback, route-level `React.lazy` code splitting, and keyboard/ARIA accessibility.

### E. Native Android Completion (Part 12)
1. Restore full Gradle wrapper (`gradlew`, `gradlew.bat`, `gradle-wrapper.jar`) using cached Gradle 8.4 distribution (`C:\Users\kavya\.gradle\wrapper\dists\gradle-8.4-bin`).
2. Default production `BuildConfig.DEFAULT_API_BASE_URL` to `https://polydrug-ai-backend.onrender.com` with `SharedPreferences` persistence for custom URL override, and fix `RetrofitClient` startup rebuild & `BuildConfig.DEBUG`-gated HTTP logging.
3. Implement cold-start session restoration (`FirebaseAuth.currentUser`), Forgot Password, native Google Sign-In UI/flow, `signOut()` clearing all user state, Dark/Light/System Compose theme parity, Guest Explorer & Quota indicator support.
4. Fix `NumericInput` local text buffer (decimal entry, empty edit, `NaN`/`Infinity` rejection), expose all 21 `FormulationPayload` fields in a guided multi-step wizard, fix `ReleaseCurveCanvas` (`dp.toPx()`, axis ticks/labels, time sorting, touch tooltip), implement real byte streaming progress, `FileProvider` + `MediaStore`/Downloads PDF open & share, `rememberSaveable`, `allowBackup="false"`, and ProGuard rules.

### F. Documentation & Verification (Parts 14–16)
1. Author all 13 documentation guides under `documentation/`.
2. Expand pytest suite, add React Vitest/build checks (if configured) + bundle/lint verification, restore and run real Android `gradlew.bat testDebugUnitTest assembleDebug`, verify all scientific, security, and functional acceptance criteria, and report deployment status cleanly without unauthorized live deploys.
