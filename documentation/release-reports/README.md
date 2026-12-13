# PolyDrug AI — Release Reports & QA Artifacts Index

**Prepared Date:** 2026-12-13  
**Repository:** `https://github.com/AKAVYASREE68/PolyDrugAI` (`main` @ `4e978f5`)  
**Proposed Release Tag:** `v1.0.0-rc.1` (Pre-release Candidate — see [QA_CONSOLIDATED_SUMMARY.md](./QA_CONSOLIDATED_SUMMARY.md) for `v1.0.0` blockers)

---

## 1. Requested Antigravity Test Artifact Status

| Requested Artifact | Local File Status | Verified Location / Disposition |
|---|---|---|
| `appium-test-report` | **Not recoverable as local file** | Documented honestly in [appium-test-report.md](./appium-test-report.md) (`Not Executed / Artifact Unavailable`). Note: An unrelated IDS/IPS Appium folder in `C:\Users\kavya\Downloads\AI_Hybrid_IDS_IPS_WebApp (1)\` is for a different project and was excluded. |
| `load-test-report` | **Not recoverable as local file** | Documented honestly in [load-test-report.md](./load-test-report.md) (`Not Executed / Artifact Unavailable`). |
| `security-test-report` | **External Antigravity artifact unrecoverable; replaced with verified repo security results** | Documented in [security-test-report.md](./security-test-report.md) using the genuine executed `pytest` security regression tests (`test_security_sprint1.py` + `test_supabase_reports.py`: 12 passed), secret scan, and `firestore.rules` audit. |
| `selenium-test-report` | **Not recoverable as local file** | Documented honestly in [selenium-test-report.md](./selenium-test-report.md) (`Not Executed / Artifact Unavailable`). |

---

## 2. Contents of `documentation/release-reports/`

- **[README.md](./README.md)** — This index mapping all release QA documents and artifact statuses.
- **[QA_CONSOLIDATED_SUMMARY.md](./QA_CONSOLIDATED_SUMMARY.md)** — Consolidated pass/fail/unverified summary across Python ML Backend, React Web, Native Android, Firebase, Supabase, and Security checks.
- **[RELEASE_NOTES.md](./RELEASE_NOTES.md)** — Full draft GitHub Release notes covering features, ML models, security hardening, test results, installation, and scientific limitations.
- **[security-test-report.md](./security-test-report.md)** — Executed security test suite, credential hygiene, and RBAC/storage verification report.
- **[appium-test-report.md](./appium-test-report.md)** — Limitation notice for unrecovered Appium runtime artifact + actual Android Gradle JVM unit test results.
- **[load-test-report.md](./load-test-report.md)** — Limitation notice for unrecovered Load test runtime artifact + implemented rate-limit/quota controls.
- **[selenium-test-report.md](./selenium-test-report.md)** — Limitation notice for unrecovered Selenium runtime artifact + actual React build and targeted JS verification results.
- **[artifacts/pytest-results.xml](./artifacts/pytest-results.xml)** — Machine-readable JUnit XML generated directly from running `pytest tests -v`.
- **[artifacts/android-PolyDrugValidationTest.xml](./artifacts/android-PolyDrugValidationTest.xml)** — Machine-readable JUnit XML generated directly from Android Gradle `:app:testDebugUnitTest`.
- **[SHA256SUMS.txt](./SHA256SUMS.txt)** — SHA-256 checksums for all proposed downloadable release report assets.
