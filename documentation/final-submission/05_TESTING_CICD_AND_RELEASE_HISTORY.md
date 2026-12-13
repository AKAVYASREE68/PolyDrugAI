# 05 — Testing Strategy, Summary, GitHub Actions CI/CD & Release History

## 1. Multi-Platform Automated Testing Strategy

| Layer | Framework & Command | Scope Covered |
|---|---|---|
| **Backend & ML Parity** | Pytest (`pytest tests -v --junitxml=...`) | API endpoints, 212-feature + 7-model numerical parity (`rtol=1e-6`), scientific validation, guest/pro quotas, RBAC, streaming limits, mocked Supabase workflows. |
| **React Frontend** | Vitest + React Testing Library (`npm run test:report`) | `serializeJsonPayload`, `Content-Type` preservation, `formatFirebaseAuthError`, `buildValidatedFormulationPayload`, Theme switching, Landing/Login/Register/Wizard/Dashboard/Admin routes & pages. |
| **Browser E2E** | Headless Playwright Chromium (`python tests/e2e/test_browser_e2e.py`) | Built `web/dist` served locally against live local Flask backend: Landing, Auth screens, `/reports -> /login` guard, Guest Explorer `#107` wizard -> `/results`, Dashboard (`0` console errors). |
| **Native Android** | Gradle 8.4 JUnit4 (`./gradlew testDebugUnitTest assembleDebug`) | PLGA domain validation, `NaN`/`Infinity` rejection, `Time > 1.0d` sorting, stoichiometry labels, Guest quotas, Firestore timeout/error fallback, Theme enum, `BuildConfig` Render URL check, Debug APK compilation. |
| **Controlled Load Test** | Python `ThreadPoolExecutor` (`python tests/load/run_load_test.py`) | Ephemeral local WSGI Flask server only (never targets production): latency average, median, P95, P99, RPS throughput, error rate. |
| **Security Checks** | Pytest + CI Git Index Secret Scan | Token verification, cross-user `403` isolation, immutable `ownerUid` rules, `.env`/secret scanning across tracked index & release staging assets. |

---

## 2. Verified Local Test Results Summary

See exact machine-generated results in [reports/PolyDrugAI_Test_Report.xlsx](./reports/PolyDrugAI_Test_Report.xlsx), [reports/PolyDrugAI_Test_Report.json](./reports/PolyDrugAI_Test_Report.json), and [reports/PolyDrugAI_Test_Report.md](./reports/PolyDrugAI_Test_Report.md).

- **Live External E2E Limitations:** Live Netlify/Render sync, interactive browser Google OAuth sign-in, physical Android device installation (`adb devices` empty), Appium mobile UI E2E, and signed Android Play Store release bundles (`signingConfigs` absent) were **not executed** and are explicitly excluded from passed totals.

---

## 3. GitHub Actions Workflows (`.github/workflows/`)

1. **[reusable-tests.yml](file:///D:/New%20Folder/PolyDrugAI/.github/workflows/reusable-tests.yml)** (`workflow_call`):
   - Runs 4 parallel verification jobs (`backend-tests`, `frontend-tests`, `android-tests`, `security-checks`), followed by `generate-report` (`if: always()`).
   - Generates `PolyDrugAI_Test_Report.xlsx`, `.json`, and `.md` via `scripts/generate_test_report.py` and uploads artifacts (`retention-days: 90`).
   - Fails the workflow if any required job fails (`exit 1` without `continue-on-error`).
2. **[ci.yml](file:///D:/New%20Folder/PolyDrugAI/.github/workflows/ci.yml)**:
   - Triggers on `push` to `main`, `pull_request` to `main`, and `workflow_dispatch`.
   - Calls `reusable-tests.yml`. On `push` to `main` only (when all checks pass), `publish-prerelease` stages safe artifacts, runs `scripts/validate_release_assets.py` (blocking secrets/models/datasets and writing `SHA256SUMS.txt`), and creates a unique GitHub Pre-release **`v1.0.0-build.<run_number>`** with `GITHUB_TOKEN`.
   - Debug APK artifacts are explicitly labelled `polydrug-ai-dev-unsigned-debug-<run_number>.apk` (**not** signed production releases).
3. **[release.yml](file:///D:/New%20Folder/PolyDrugAI/.github/workflows/release.yml)**:
   - Triggers on explicit release tags (`v*.*.*`, excluding `v1.0.0-build.*`) or `workflow_dispatch` inputs (`tag`, `prerelease`), gating publication on full `reusable-tests.yml` completion.

---

## 4. Release History

- `364cc22` — Initial PolyDrug AI multi-platform scaffold.
- `1bea9bd` — Production frontend & backend environment configuration.
- `4e978f5` — Consolidated security hardening, Google Sign-In/Prediction fixes, Android & Web redesign, and clean secret-scrubbed Git history.
- *(Pending current CI push)* — Repaired Gradle 8.4 wrapper, automated Vitest/Playwright/Load suites, OpenPyXL 8-sheet Excel reporter, GitHub Actions CI/CD auto-prerelease workflows, and Final Submission Package.
