# PolyDrug AI — Mobile Appium Automated QA Framework Documentation

## 1. Overview & Stack (₹0 Open-Source Toolchain)

- **Target Application:** PolyDrug AI Native Android (`com.polydrugai.app` / `com.polydrugai.app.MainActivity`)
- **UI Framework:** Kotlin + Jetpack Compose + Material Design 3
- **Automation Stack:** Appium 2 + `appium-uiautomator2-driver@3.9.4` + Python 3.11 + `Appium-Python-Client` + `pytest`
- **Design Pattern:** Strict **Page Object Model (POM)** with explicit `WebDriverWait` synchronization, Compose `testTagsAsResourceId = true` semantic locators, W3C `mobile: scrollGesture` / `mobile: clickGesture`, and automatic device/APK detection.
- **ML Inference Backend:** Local isolated Flask REST API serving all **7 original Ablation C models** (`LightGBM`, `RandomForest`, `CatBoost`, `XGBoost`, `DecisionTree`, `NeuralNetwork`, `LogisticRegression_TTR`) from `original_source/outputs_v2_concise/` alongside `standardized_df.pkl` (no mocked predictions).

## 2. Environment & Application Auto-Detection

Implemented in [env_detector.py](../mobile-appium-tests/utils/env_detector.py) and [adb_helpers.py](../mobile-appium-tests/utils/adb_helpers.py):

1. Detects Java JDK (`java -version`), Android SDK (`ANDROID_HOME`, `ANDROID_SDK_ROOT`, OS defaults), `adb`, `aapt2`, Node.js, Appium 2 binary, and `uiautomator2` driver.
2. Discovers connected online Android devices/emulators via `adb devices -l`.
3. Auto-detects `app-debug.apk` under `android/app/build/outputs/apk/debug/` and verifies `packageName` (`com.polydrugai.app`) and `launchActivity` (`com.polydrugai.app.MainActivity`) via `aapt2 dump badging` (with static `build.gradle.kts` / `AndroidManifest.xml` fallback).

## 3. Page Object Model Architecture

| Module | Screen / Responsibility |
| --- | --- |
| [base_page.py](../mobile-appium-tests/pages/base_page.py) | `WebDriverWait`, Compose `UiSelector().resourceId(...)`, bi-directional vertical scrolling (`mobile: scrollGesture`), bottom-bar safe tapping (`mobile: clickGesture`), theme & orientation switching |
| [auth_page.py](../mobile-appium-tests/pages/auth_page.py) | Sign In, Sign Up field toggles, Password masking checks, Forgot Password validation, Google Sign-In config guard, Guest Explorer CTA |
| [dashboard_page.py](../mobile-appium-tests/pages/dashboard_page.py) | Live KPI cards (`7/7` models, quota remaining, PLGA formulations), `MODEL_CARD.md` hold-out table, Quick Presets (`Fast`, `Medium`, `Slow`) |
| [prediction_page.py](../mobile-appium-tests/pages/prediction_page.py) | Quick presets, model tier locks, 4 expandable descriptor cards, Ablation C `Time > 1.0 day` & non-finite `NaN/Infinity` guards |
| [results_page.py](../mobile-appium-tests/pages/results_page.py) | `Release Profile` / `Preset Comparison` tabs, `Clipped [0-1]` vs `Raw Model Output` toggles, `ReleaseCurveCanvas` tap crosshair, FileProvider local PDF preview, Scientific notices |
| [history_catalog_page.py](../mobile-appium-tests/pages/history_catalog_page.py) | Profile & quota display, Dark/Light/System selector, persisted Flask API Base URL & reconnect, History list/open/delete, `standardized_df.pkl` catalog filter |

## 4. Defect Audit & Application Improvements Identified

1. **Offline / Invalid API URL Feedback Defect (`CatalogAndHistoryScreen.kt`):**
   - *Before:* Changing `Flask API Base URL` in History/Settings and tapping `Save & Reconnect` updated `viewModel.errorMessage` on failure, but `CatalogAndHistoryScreen` never rendered `errorMessage` or `statusMessage` inline—giving zero immediate feedback on reconnect failures.
   - *Fix:* Rendered inline `hist_api_error_text` and `hist_api_status_text` feedback inside `CatalogAndHistoryScreen.kt`.
2. **UI Accessibility & Orientation Locators Across Compose Screens:**
   - Added deterministic `Modifier.testTag` identifiers (`auth_forgot_btn`, `auth_reset_btn`, `dash_quota_kpi`, `dash_dataset_kpi`, `dash_preset_*`, `dash_model_row_*`, `pred_section_*`, `pred_num_*`, `res_canvas`, `hist_api_url_field`, `hist_drug_item_*`, `hist_polymer_item_*`) exposed via `testTagsAsResourceId = true` so both Portrait and Landscape scroll helpers locate controls reliably without brittle pixel coordinates.
3. **CI Emulator Hypervisor & Line-Scope Fixes (`.github/workflows/test.yml` & `.github/workflows/appium-python-e2e.yml`):**
   - Switched CI Android 14 emulator jobs from `macos-15` (`HVF error: HV_UNSUPPORTED`) to `ubuntu-latest` with `/dev/kvm` udev permissions (`x86_64` system image) and consolidated working directory / environment bindings.

## 5. Automated Test Suite Inventory (64 Executable + 3 Conditional/Manual Specs)

| Suite File | Category | Count | Scope |
| --- | --- | --- | --- |
| `test_01_install_and_launch.py` | 1. Install & Launch | 6 | APK/package/activity discovery, `versionCode=2`/`versionName=2.0.0`, `INTERNET` grant, `FileProvider`, cold launch, brand UI |
| `test_02_auth_and_session.py` | 2. Auth & Session | 10 | Sign In controls, masked password, Google Sign-In config guard, Sign Up toggle, Forgot Password reset validation, blank/invalid errors, Guest entry/signout |
| `test_03_navigation_and_ui.py` | 3. Navigation & UI | 8 | Bottom bar visibility rules, 4-tab round-trip, Launch Wizard CTA, Header Sign In, hardware Back key, Results tabs, empty card, Catalog -> Predict |
| `test_04_dashboard_and_catalog.py` | 4. Dashboard & Catalog | 8 | `7/7` KPIs & quota/dataset counters, all 7 hold-out MAE/RMSE rows, Quick Presets & prefill, `standardized_df.pkl` search & clear |
| `test_05_prediction_validation.py` | 5. Validation & Presets | 10 | Guest notice & LightGBM lock, Fast/Medium/Slow presets, accordion toggle, Time `<= 1.0`, boundary `1.0`, empty, `NaN/Infinity/abc` |
| `test_06_core_ml_results_pdf.py` | 6. Core ML, Results & PDF | 10 | Live `/api/predict` inference (`MAE 0.129`, `RMSE 0.201`), chronological time sorting, Canvas geometry & crosshair tap, Clip vs Raw, Slow < Fast kinetic check, 90d extrapolation notice, Dashboard curve + quota decrement, Guest upload/compare locks, local `FileProvider` PDF, History create/open/delete |
| `test_07_theme_lifecycle_stability.py` | 7. Theme, Lifecycle & Stability | 12 | `LIGHT`/`DARK`/`SYSTEM` switching, cold-restart theme persistence, Portrait/Landscape rotation retention, background/foreground retention, invalid API URL reconnect recovery, offline/airplane toggle recovery, 12x rapid tab stress, `1.30x` accessibility font scale, small-viewport scrollability, backend `/api/models` parity, `logcat` zero crash/ANR audit |
| `test_08_manual_and_conditional.py` | 8. Manual & Feature N/A | 3 | Conditional specs: `TC-MOB-MAN-01` Google OAuth interactive picker, `TC-MOB-MAN-02` authenticated Firebase/Supabase E2E, `TC-MOB-MAN-03` Push Notifications (N/A per manifest) |

## 6. Generated Reports & CI/CD Quality Gate

Every run produces 5 synchronized reports in `mobile-appium-tests/reports/`:
- `Appium_Pytest_E2E_Report.html` (dark navy interactive report with base64 failure PNGs)
- `Appium_Pytest_E2E_Report.xlsx` (Executive Summary, Category Breakdown, Detailed Test Cases, Failures & Manual Queue)
- `Appium_Pytest_E2E_Report.pdf` (executive summary chart + paginated result tables)
- `appium-pytest-junit.xml` & `pytest-raw-junit.xml`
- `appium-pytest-results.json`

CI/CD workflow [appium-python-e2e.yml](../.github/workflows/appium-python-e2e.yml) builds the debug APK, boots Android 14 under KVM, runs all 64+ cases, enforces `quality_gate.py` (`executed >= 60` and `failed == 0`), and uploads `Appium-Python-Pytest-E2E-Reports`.
