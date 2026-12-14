# PolyDrug AI — Mobile Appium E2E Automation Framework (Python + Pytest + UiAutomator2)

End-to-end automated QA framework built with **Appium 2**, **Python 3.11+**, **Pytest**, **UiAutomator2**, and a strict **Page Object Model (POM)** architecture for the native Kotlin / Jetpack Compose Android application (`com.polydrugai.app`).

## Framework Architecture

```
mobile-appium-tests/
├── pytest.ini                         # Pytest markers & discovery settings
├── requirements.txt                   # Open-source Python test & reporting stack (₹0 budget)
├── config/
│   └── settings.py                    # Capability builder & explicit wait / endpoint config
├── utils/
│   ├── env_detector.py                # Auto-detect JDK, Android SDK, ADB, aapt2, Node, Appium, APK, device
│   ├── adb_helpers.py                 # Package telemetry, INTERNET perm, FileProvider, network toggle, logcat
│   ├── process_manager.py             # Managed local Flask 7-model ML API + Appium 2 subprocesses
│   └── report_generator.py            # Generates HTML, Excel (.xlsx), PDF (.pdf), JUnit XML, and JSON reports
├── pages/
│   ├── base_page.py                   # POM BasePage: WebDriverWait, Compose resourceId, UiAutomator2 scroll/clickGesture
│   ├── auth_page.py                   # AuthScreen POM
│   ├── dashboard_page.py              # DashboardScreen POM
│   ├── prediction_page.py             # PredictionScreen POM
│   ├── results_page.py                # ResultsAndComparisonScreen POM
│   └── history_catalog_page.py        # CatalogAndHistoryScreen POM
└── tests/
    ├── test_01_install_and_launch.py  # 6 tests: APK, package, INTERNET perm, FileProvider, cold launch, brand UI
    ├── test_02_auth_and_session.py    # 10 tests: controls, Password mask, Google guard, Sign Up toggle, Reset, validation, Guest
    ├── test_03_navigation_and_ui.py   # 8 tests: Bottom bar, 4-tab round trip, Wizard CTA, Back key, Segmented tabs, Catalog->Predict
    ├── test_04_dashboard_and_catalog.py # 8 tests: 7/7 KPI, Hold-out 7 models, Quick Presets, Catalog filter & clear
    ├── test_05_prediction_validation.py # 10 tests: Guest lock, Fast/Med/Slow presets, Accordion, Time<=1/boundary/empty/NaN
    ├── test_06_core_ml_results_pdf.py # 10 tests: Live /api/predict, sorting, Canvas tap, Raw vs Clip, Slow vs Fast, PDF, History CRUD
    ├── test_07_theme_lifecycle_stability.py # 12 tests: Themes, restart persistence, Portrait/Landscape, Background, Offline/Recovery, Font 1.3x, API parity, Logcat crash/ANR
    └── test_08_manual_and_conditional.py # 3 explicit conditional/manual specs (Google OAuth Consent, Live Firebase Secrets, Push N/A)
```

## Running Locally (Physical USB Device or Emulator)

1. Build APK pointing to local Flask backend (or emulator loopback `10.0.2.2:5000`; for physical USB phone use `adb reverse tcp:5000 tcp:5000` and `http://127.0.0.1:5000`):
   ```powershell
   cd android
   .\gradlew.bat :app:assembleDebug "-PPOLYDRUG_API_URL=http://10.0.2.2:5000" --no-daemon
   ```
2. Ensure Appium dependencies are available (`npm --prefix appium-testing ci` and `pip install -r mobile-appium-tests/requirements.txt`).
3. Verify device is attached (`adb devices`) and run the complete Pytest suite:
   ```powershell
   cd mobile-appium-tests
   pytest -v --junitxml=reports/pytest-raw-junit.xml
   ```

## Generated Reports

After execution finishes, all multi-format QA deliverables are written into `mobile-appium-tests/reports/`:
- `Appium_Pytest_E2E_Report.html` (Interactive dashboard + base64 failure PNG links)
- `Appium_Pytest_E2E_Report.xlsx` (Executive Summary, Category Breakdown, Detailed Test Cases, Failures & Manual Queue)
- `Appium_Pytest_E2E_Report.pdf` (Multi-page executive chart + paginated tables)
- `appium-pytest-junit.xml` & `pytest-raw-junit.xml`
- `appium-pytest-results.json`
- `screenshots/` & `logs/session-logcat.txt`

## Manual / Conditional Specs (Never Fabricated)
- `TC-MOB-MAN-01` (Google OAuth interactive account picker) requires a signed-in Google account on device, Play Services, registered SHA-1 in Firebase Console, and `google-services.json` (`POLYDRUG_LIVE_GOOGLE_ACCOUNT=1`).
- `TC-MOB-MAN-02` (Authenticated Researcher cloud E2E) requires live Firebase test account env vars (`POLYDRUG_TEST_EMAIL`, `POLYDRUG_TEST_PASSWORD`) and Supabase secret configuration.
- `TC-MOB-MAN-03` (Push Notifications) is explicitly marked Not Applicable because `AndroidManifest.xml` does not implement FCM or `POST_NOTIFICATIONS`.
