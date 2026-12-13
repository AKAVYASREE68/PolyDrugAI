# PolyDrug AI — Final Year Project Submission Package Index & Checklist

**Project Title:** PolyDrug AI — Intelligent Polymer–Drug Conjugate Analytics and Controlled Drug Release Prediction System  
**Repository:** `https://github.com/AKAVYASREE68/PolyDrugAI` (`main`)  
**Live Web URL:** `https://polydrugai.netlify.app`  
**Live API URL:** `https://polydrug-ai-backend.onrender.com`  
**Android Application ID:** `com.polydrugai.app`  
**Upstream Research Attribution:** `Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI` (`e04529edbf4b07b1780fc99185f696c25f215ff3`)

---

## 1. Submission Package Contents (`documentation/final-submission/`)

| # | Submission File | Required Topics Covered |
|---|---|---|
| 1 | [README.md](./README.md) | Package Index & Master Submission Readiness Checklist |
| 2 | [01_PROJECT_OVERVIEW_AND_ARCHITECTURE.md](./01_PROJECT_OVERVIEW_AND_ARCHITECTURE.md) | 1. Project Overview, 2. System Architecture, 3. Technology Stack, 4. Feature Documentation |
| 3 | [02_INSTALLATION_AND_DEPLOYMENT_GUIDE.md](./02_INSTALLATION_AND_DEPLOYMENT_GUIDE.md) | 5. Installation Guide, 6. Web Deployment Guide, 7. Android Installation Guide & SHA Fingerprints |
| 4 | [03_ML_METHODOLOGY_AND_LIMITATIONS.md](./03_ML_METHODOLOGY_AND_LIMITATIONS.md) | 8. ML Methodology (212 Features), 9. Seven Model Descriptions, 10. Scientific Limitations & Disclaimers |
| 5 | [04_API_DATABASE_AND_SECURITY.md](./04_API_DATABASE_AND_SECURITY.md) | 11. API Documentation, 12. Database & Storage Schema, 13. Security Documentation |
| 6 | [05_TESTING_CICD_AND_RELEASE_HISTORY.md](./05_TESTING_CICD_AND_RELEASE_HISTORY.md) | 14. Test Strategy, 16. Test Summary, 17. GitHub Actions Workflows, 18. Release History |
| 7 | [06_USER_AND_DEVELOPER_MANUAL.md](./06_USER_AND_DEVELOPER_MANUAL.md) | 19. User Manual, 20. Developer Manual |
| 8 | [reports/PolyDrugAI_Test_Report.xlsx](./reports/PolyDrugAI_Test_Report.xlsx) | 15. Latest Genuine Excel Test Report (plus `.json` and `.md` companions) |

---

## 2. Final Submission Checklist (Honest Verification Status)

| Item / Capability | Implementation | Verification Status | Exact Notes & Remaining Manual Steps |
|---|---|---|---|
| **Python Flask ML API (`backend/`)** | Completed | **Tested** | All 7 preserved models + 212-feature parity verified via `pytest` (`29` tests) and controlled local load test (`40` concurrent requests, `0%` errors). |
| **React + Vite Web App (`web/`)** | Completed | **Tested** | `npm run test:report` (Vitest `12` tests), `npm run build` (`vite v6.4.6`), and local Playwright headless Chrome E2E (`5` tests) all passed cleanly. |
| **Native Kotlin Android App (`android/`)** | Completed | **Partially Tested** | Repaired Gradle Wrapper (`8.4`), passed `PolyDrugValidationTest` (`14` JVM unit tests) and `assembleDebug`; no physical device attached (`adb devices` empty) and no release signing keystore configured. |
| **Firebase Email/Password Auth & Firestore** | Completed | **Partially Tested** | Web/Android integration implemented and rules unit-tested (`test_security_sprint1.py`); latest `firestore.rules` deploy to live `polydrugai` and browser Google OAuth interactive sign-in require user console/browser action. |
| **Android Google Sign-In (`Credential Manager`)** | Completed | **Requires Manual Configuration** | Debug SHA-1 (`52:32:02:97:7E:9F:4D:29:0F:B2:EB:84:9F:BD:6C:64:57:D2:D4:1B`) & SHA-256 generated; awaiting registration in Firebase Console (`polydrugai`) + updated `google-services.json` (`oauth_client`). |
| **Private Supabase PDF Storage (`polydrug-reports`)** | Completed | **Tested (Local Server) + Mocked (CI)** | Live private bucket verified (`public=False`, `15 MB` cap, `application/pdf`) via `backend/.env`; CI runs isolated HTTP/Firebase mocks (`7` tests). |
| **Excel/JSON/MD Test Reporting Pipeline** | Completed | **Tested** | `scripts/generate_test_report.py` verified locally with 8 formatted Excel sheets, live formulas, conditional formatting, and Bar/Pie charts. |
| **GitHub Actions CI/CD & Auto Pre-Release** | Completed | **Partially Tested** | Workflows (`reusable-tests.yml`, `ci.yml`, `release.yml`) authored and YAML/asset-validated locally; remote GitHub Actions execution triggers once pushed to `origin/main`. |
| **Live Production Deployment Sync** | Pending User Approval | **Not Tested (New Changes)** | Render (`polydrug-ai-backend.onrender.com`) and Netlify (`polydrugai.netlify.app`) remain on earlier builds until pushed/deployed with environment variables synced. |
| **Physical Device / Appium Mobile E2E** | Not Implemented | **Not Tested** | No Appium suite or physical device run executed; documented transparently without fabricated outputs. |
| **Independent Clinical / Wet-Lab Validation** | Out of Scope | **Not Tested** | Platform preserves upstream research accuracy claims only (`MODEL_CARD.md`); not clinically validated. |
