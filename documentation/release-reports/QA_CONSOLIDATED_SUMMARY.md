# PolyDrug AI — Consolidated QA Summary

**Audit & Verification Date:** 2026-12-13  
**Base Commit Verified:** `4e978f5` (`main`)  
**Release Readiness Assessment:** Recommended tag **`v1.0.0-rc.1` (Pre-release)** until Android release signing, live Render/Netlify redeployment of `4e978f5`, and real-device/browser E2E suites complete.

---

## 1. Executed & Verified Checks

| Component / Suite | Command / Evidence | Result | Passed | Failed | Skipped | Scope & Notes |
|---|---|---|---|---|---|---|
| **Flask Backend & ML Parity (`pytest`)** | `.\.venv\Scripts\python.exe -m pytest tests -v` ([pytest-results.xml](./artifacts/pytest-results.xml)) | **PASS** | 29 | 0 | 0 | API routes (6), 212-feature + 7-model numerical parity vs raw upstream `.pkl` models (8), scientific validation & quotas (3), Sprint 1 security (5), Supabase report endpoints with mocked HTTP/Firebase (7). |
| **React + Vite Production Build** | `npm.cmd run build` in `web/` (`vite v6.4.6`) | **PASS** | 1 | 0 | 0 | `2302` modules bundled cleanly into `web/dist/` (`9.71s`); verified zero backend secrets or `localhost` URLs in `dist/`. |
| **Native Android Unit Tests** | `gradle-8.4 testDebugUnitTest --offline` ([android-PolyDrugValidationTest.xml](./artifacts/android-PolyDrugValidationTest.xml)) | **PASS** | 10 | 0 | 0 | `PolyDrugValidationTest` (`0.623s`): PLGA domain defaults, `NaN`/`Infinity` rejection, `Time > 1.0d` sorting, stoichiometry labels, URL normalization, Guest quota invariants, Firestore fallback, and Supabase report schema limits. Note: `.\gradlew.bat` threw `ClassNotFoundException: org.gradle.wrapper.GradleWrapperMain`; cached Gradle 8.4 ran the build. |
| **Native Android Debug APK Build** | `gradle-8.4 assembleDebug --offline` | **PASS** | 1 | 0 | 0 | Produced `android/app/build/outputs/apk/debug/app-debug.apk` (`21,253,912` bytes). **Not suitable as a production release binary** (debug-signed). |
| **Live Private Supabase Bucket Probe** | Local Flask `create_app()` reading `backend/.env` | **PASS** | 2 | 0 | 0 | Verified private bucket `polydrug-reports` (`public=False`, `15728640` bytes max, `["application/pdf"]`) and `list_user_reports()` access. |
| **Git Secret & Hygiene Audit** | `secret_scan.py` + `git diff --cached --check` | **PASS** | — | 0 | — | Zero secrets in commit `4e978f5`; `backend/.env.example` contains placeholder only; `.env` and credentials excluded by `.gitignore`. |

---

## 2. Unverified / Missing / Blocked Items

1. **Android Signed Release APK / AAB (`assembleRelease` / `bundleRelease`):** **Not built (Blocked).** `android/app/build.gradle.kts` has no `signingConfigs` block and no release keystore / `keystore.properties` exists in the repository. Unsigned debug APKs are excluded from GitHub Release binaries.
2. **Antigravity Runtime Artifacts (`appium-test-report`, `load-test-report`, `security-test-report`, `selenium-test-report`):** Could not be recovered as local files from disk or Antigravity storage (only prompt references exist in conversation logs). Genuine local security test evidence (`pytest`) is provided in [security-test-report.md](./security-test-report.md); Appium, Load, and Selenium E2E tests remain **Not Executed** for PolyDrug AI.
3. **Production Deployment Sync:** Live `https://polydrugai.netlify.app` and `https://polydrug-ai-backend.onrender.com` must be redeployed from `main` (`4e978f5`) with matching Netlify (`VITE_FIREBASE_*`, `VITE_API_BASE_URL`) and Render (`SUPABASE_SECRET_KEY`, `ALLOWED_ORIGINS`, `POLYDRUG_GUEST_SECRET`) environment variables before running full live production E2E verification.
4. **Live Android Google Sign-In:** `android/app/google-services.json` currently has `"oauth_client": []`; SHA-1 fingerprint and Web Client ID (`GOOGLE_WEB_CLIENT_ID`) must be configured in Firebase Console before live device testing.
5. **Upstream ML Model / Dataset Redistribution:** `original_source/` (`Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI`, commit `e04529edbf4b07b1780fc99185f696c25f215ff3`) has no `LICENSE` file; `.pkl` models and `standardized_df.pkl` are **excluded** from downloadable release archives.
