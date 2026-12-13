# 06 — User Manual & Developer Manual

## Part A: Researcher User Manual

### 1. Access Tiers
- **Guest Explorer (No Sign-Up):** Click **Explore as Guest** on `/login` or **Launch Prediction** on `/`. Grants `2` predictions/day using **LightGBM** and predefined Slow (`#264`), Medium (`#107`), or Fast (`#142`) PLGA presets. Cloud history, saved catalogs, and PDF uploads are disabled.
- **Free Researcher (Google Sign-In or Email Registration):** Unlocks all **7 ML models**, custom 21-descriptor formulations, overlay comparisons, saved drugs/polymers, up to `10` cloud prediction history records, and private PDF report storage (`5/day`).
- **Admin:** Verified administrators (`role: "admin"` claim + Firestore profile) can inspect `/admin` status and audit cross-user records via backend API.

### 2. Running a Controlled Drug Release Prediction
1. Navigate to **Prediction Wizard** (`/predict`).
2. Load a preset (**Slow #264**, **Medium #107**, **Fast #142**) or enter descriptors across Steps 1–4 (`Drug Properties`, `Polymer PLGA MW & LA:GA`, `Formulation Parameters`, `Release Kinetics + Time > 1.0d`).
3. On Step 5 (**Review & Select ML Models**), pick a primary model and optional overlay models, then click **Run Prediction**.
4. Inspect **Results** (`/results/<id>`) with `Raw`, `Clipped [0, 1]`, or `%` views and read all applicability warnings before exporting PDF reports on **Reports** (`/reports`).

---

## Part B: Developer Maintenance Manual

### 1. Key Code Directories
- `backend/`: `app.py` (app factory, size caps, rate limiting), `config/settings.py` (env loading & domain constants), `ml_engine/` (`feature_builder.py`, `model_registry.py`, `compat.py`), `services/` (`prediction_service.py`, `reference_service.py`, `quota_service.py`, `firebase_auth_service.py`, `supabase_storage_service.py`), `api/` (`routes.py`, `report_routes.py`).
- `web/src/`: `context/` (`AuthContext.jsx`, `ResearchContext.jsx`, `ThemeContext.jsx`), `services/` (`api.js`, `firebase.js`), `pages/` (14 routes), `components/scientific/`, `test/` (Vitest suites).
- `android/app/src/`: `data/` (`ApiModels.kt`, `RetrofitClient.kt`, `FirebaseRepository.kt`), `ui/` (`AuthScreens.kt`, `DashboardScreen.kt`, `PredictionScreen.kt`, `ResultsAndComparisonScreen.kt`, `CatalogAndHistoryScreen.kt`, `MainViewModel.kt`, `Theme.kt`), `utils/PdfReportGenerator.kt`, `test/` (`PolyDrugValidationTest.kt`).
- `scripts/`: `generate_test_report.py` (13-sheet OpenPyXL Excel generator), `collect_build_results.py`, `export_suite_md.py`, and `validate_release_assets.py` (asset secret gate + SHA-256 generator).

### 2. Local End-to-End Verification Commands
```powershell
# 1. Backend tests & controlled load benchmark
cd "D:\New Folder\PolyDrugAI"
.\.venv\Scripts\python.exe -m pytest tests -v --junitxml=test-results\pytest-results.xml
.\.venv\Scripts\python.exe tests\load\run_load_test.py --output test-results\load-test-results.json

# 2. Frontend unit tests, build, and Playwright E2E
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
cd "D:\New Folder\PolyDrugAI\web"
npm.cmd run test:report
npm.cmd run build
cd "D:\New Folder\PolyDrugAI"
.\.venv\Scripts\python.exe tests\e2e\test_browser_e2e.py --output test-results\e2e-results.json

# 3. Android unit tests & debug APK
$env:JAVA_HOME = "C:\Program Files\Java\jdk-17"
cd "D:\New Folder\PolyDrugAI\android"
.\gradlew.bat testDebugUnitTest assembleDebug --no-daemon

# 4. Generate Excel, JSON & Markdown Reports
cd "D:\New Folder\PolyDrugAI"
.\.venv\Scripts\python.exe scripts\generate_test_report.py `
  --pytest-xml test-results\pytest-results.xml `
  --vitest-json web\test-results\vitest-results.json `
  --android-xml android\app\build\test-results\testDebugUnitTest\TEST-com.polydrugai.app.PolyDrugValidationTest.xml `
  --load-json test-results\load-test-results.json `
  --e2e-json test-results\e2e-results.json `
  --output-dir test-results
```

### 3. Critical Rules for Future Contributors
- **Never** modify `original_source/` or `standardized_df.pkl`.
- **Never** commit `.env`, `google-services.json`, service-account JSONs, or `.jks`/`.keystore` files.
- **Never** skip `validate_release_assets.py` or `submodules: recursive` in CI workflows.
