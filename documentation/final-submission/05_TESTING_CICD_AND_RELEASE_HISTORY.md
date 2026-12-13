# 05 — Testing Strategy, Summary, GitHub Actions CI/CD & Release History

## 1. Multi-Platform Automated Testing Strategy

| Layer | Framework & Command | Scope Covered |
|---|---|---|
| **Backend & ML Parity** | Pytest (`pytest tests -v --junitxml=...`) | API endpoints, 212-feature + 7-model numerical parity (`rtol=1e-6`), scientific validation, guest/pro quotas, RBAC, streaming limits, mocked Supabase workflows. |
| **React Frontend** | Vitest + React Testing Library (`npm run test:report`) | `serializeJsonPayload`, `Content-Type` preservation, `formatFirebaseAuthError`, `buildValidatedFormulationPayload`, Theme switching, Landing/Login/Register/Wizard/Dashboard/Admin routes & pages. |
| **Browser E2E** | Headless Playwright Chromium (`python tests/e2e/test_browser_e2e.py`) | Built `web/dist` served locally against live local Flask backend: Landing, Auth screens, `/history`, `/reports`, `/compare -> /login` guards, Guest Explorer `#107` wizard -> `/results`, responsive Dashboard (`0` console errors). Selenium WebDriver Grid tracked honestly as `NOT EXECUTED`. |
| **Native Android** | Gradle 8.4 JUnit4 (`./gradlew testDebugUnitTest assembleDebug`) | `17` Kotlin unit tests: PLGA domain validation, `NaN`/`Infinity` rejection, `Time > 1.0d` sorting, stoichiometry labels, Guest quotas, Firestore timeout/error fallback, Navigation routes, Release graph bounds math, Theme enum, `BuildConfig` Render URL check, Debug APK compilation. |
| **Appium Mobile UI** | Appium Python Client (`python tests/mobile_appium/run_appium_suite.py`) | Probes `adb devices` & Appium server (`127.0.0.1:4723`): runs native UI tests when emulator/device is attached, or cleanly records `NOT EXECUTED` diagnostics. |
| **Security, SAST & DAST** | `run_security_policy.py`, `run_sast.py`, `run_dast_local.py`, `pytest test_security_sprint1.py` | Firestore ownership/immutability rules, Bandit SAST, `pip-audit`, `npm audit --omit=dev` (zero critical runtime CVEs after `jspdf@^4.2.1` upgrade), XSS/secret scans, and `10` live local WSGI DAST attack probes. |
| **Controlled Load Test** | Python `ThreadPoolExecutor` (`python tests/load/run_load_test.py`) | Ephemeral local WSGI Flask server only (never targets production): latency average, median, P95, P99, RPS throughput, error rate. |
| **Build Verification** | `scripts/collect_build_results.py` | Verifies 7/7 backend ML models load, `web/dist` bundle, unsigned dev `app-debug.apk` checksum, `TEST-*.xml`, and marks production release signing `NOT EXECUTED`. |

---

## 2. Verified Local Test Results Summary

See exact machine-generated results in [reports/PolyDrugAI_Complete_Test_Report.xlsx](./reports/PolyDrugAI_Complete_Test_Report.xlsx), [reports/PolyDrugAI_Complete_Test_Report.json](./reports/PolyDrugAI_Complete_Test_Report.json), and [reports/PolyDrugAI_Complete_Test_Report.md](./reports/PolyDrugAI_Complete_Test_Report.md).

- **Latest Local Pre-Push Complete Run (`90` passed, `0` failed, `0` skipped, `7` `NOT EXECUTED` infrastructure items, `100.00%` of executed checks).**
- **Live External & Infrastructure Limitations (`NOT EXECUTED`):** Appium native UI tests (`5` planned cases without emulator/Appium server), Selenium WebDriver Grid (`1` check while Playwright Chromium ran browser E2E), signed Android Play Store release bundles (`signingConfigs` absent), live interactive browser Google OAuth sign-in, and physical Android device installation are honestly marked `NOT EXECUTED` / pending manual check.

---

## 3. GitHub Actions Workflows (`.github/workflows/`)

1. **[reusable-tests.yml](file:///D:/New%20Folder/PolyDrugAI/.github/workflows/reusable-tests.yml)** (`workflow_call`, SHA-pinned official actions on Node 24 / Python 3.11 / JDK 17 + `gradle/actions/setup-gradle`):
   - Runs independent verification jobs (`backend-tests`, `frontend-tests`, `android-tests`, `security-tests`, `sast-scan`, `dast-scan`, `browser-e2e-tests`, `appium-check`, `load-tests`, `build-verification`), followed by `generate-report` (`if: always()`).
   - Generates 13-sheet `PolyDrugAI_Complete_Test_Report.xlsx`, `.json`, and `.md` via `scripts/generate_test_report.py` and uploads **11 individual artifacts** (`PolyDrugAI-Complete-Test-Report`, `backend-test-reports`, `frontend-test-reports`, `android-test-reports`, `appium-test-reports`, `selenium-test-reports`, `security-test-reports`, `sast-reports`, `dast-reports`, `load-test-reports`, `build-reports`) with `if: always()` and `retention-days: 90`.
   - Enforces a strict CI gate that fails (`exit 1`) if any required job failed — even if an upstream crash produced zero test records (`continue-on-error` is never used to mask suite failures).
2. **[ci.yml](file:///D:/New%20Folder/PolyDrugAI/.github/workflows/ci.yml)**:
   - Triggers on `push` to `main`, `pull_request` to `main`, and `workflow_dispatch`.
   - Calls `reusable-tests.yml`. On `push` to `main` only (when all checks pass), `publish-prerelease` stages all 11 safe artifacts, runs `scripts/validate_release_assets.py` (blocking secrets/models/datasets and writing `SHA256SUMS.txt`), and creates a unique GitHub Pre-release **`v1.0.0-build.<run_number>`** with `GITHUB_TOKEN`.
   - Debug APK artifacts are explicitly labelled `polydrug-ai-dev-unsigned-debug-<run_number>.apk` (**not** signed production releases).
3. **[release.yml](file:///D:/New%20Folder/PolyDrugAI/.github/workflows/release.yml)**:
   - Triggers on explicit release tags (`v*.*.*`, excluding `v1.0.0-build.*`) or `workflow_dispatch` inputs (`tag`, `prerelease`), gating publication on full `reusable-tests.yml` completion.

---

## 4. Release History

- `364cc22` — Initial PolyDrug AI multi-platform scaffold.
- `1bea9bd` — Production frontend & backend environment configuration.
- `4e978f5` — Consolidated security hardening, Google Sign-In/Prediction fixes, Android & Web redesign, and clean secret-scrubbed Git history.
- `17b16b9` — Initial CI/CD pipeline (identified Node 20 `undici@8` crash & Android Maven Central `429` root causes, documented in `CI_FAILURE_ROOT_CAUSE_REPORT.md`).
- *(Current CI update)* — Fixed CI root causes (Node 24, GCS Maven Central mirror + Gradle cache, `pytest.ini` exclusion, `jsPDF` critical CVE patch, sanitized DAST error payloads, Security/SAST/DAST/Appium/Selenium/Load/Build suites, 13-sheet Excel report, 11 individual artifacts, and SHA-pinned GitHub Actions).
