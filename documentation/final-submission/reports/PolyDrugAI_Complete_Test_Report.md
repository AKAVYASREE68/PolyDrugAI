# PolyDrug AI — Complete Automated Verification & Test Report

- **Repository:** `AKAVYASREE68/PolyDrugAI` (`main` @ `local-verify`)
- **Workflow Run:** `local-complete` | **Generated (UTC):** 2026-12-13 15:21:02 UTC
- **Overall Workflow Status:** **PASSED**

## Executive Totals

| Metric | Value |
|---|---:|
| Total Test Records | 118 |
| Passed | 104 |
| Failed | 0 |
| Skipped | 0 |
| Not Executed | 14 |
| Pass Percentage (of Executed) | 100.00% |

## Suite Summary

| Suite | Total | Passed | Failed | Skipped | Not Executed |
|---|---:|---:|---:|---:|---:|
| Backend Tests | 24 | 24 | 0 | 0 | 0 |
| Frontend Tests | 12 | 12 | 0 | 0 | 0 |
| Android Tests | 18 | 18 | 0 | 0 | 0 |
| Appium Tests | 13 | 0 | 0 | 0 | 13 |
| Selenium Tests | 18 | 18 | 0 | 0 | 0 |
| Security Tests | 11 | 11 | 0 | 0 | 0 |
| SAST Results | 6 | 6 | 0 | 0 | 0 |
| DAST Results | 10 | 10 | 0 | 0 | 0 |
| Load Test Results | 1 | 1 | 0 | 0 | 0 |
| Build Results | 5 | 4 | 0 | 0 | 1 |

## Controlled Local Load Benchmark

- **Target:** `isolated_local_wsgi_server` (`concurrency=4`)
- **Requests:** 400 (400 ok, 0 failed, 0.0% err)
- **Latency (ms):** Avg `64.332` | Median `36.12` | P95 `175.416` | P99 `489.385`
- **Throughput:** `61.8 RPS`

## Failed Tests

- Zero failed or errored tests.

## Infrastructure Items Marked NOT EXECUTED (Honest Reporting)

- **[1. Functional Testing] `Launch com.polydrugai.app MainActivity`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[1. Functional Testing] `Render Researcher Login & Google Sign-In Controls`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[1. Functional Testing] `Enter Guest Explorer & Load Dashboard Cards`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[2. UI/UX Testing] `Switch Dark / Light / System Compose Theme`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[3. Compatibility Testing] `Verify Portrait & Landscape Orientation Layout`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[4. Performance Testing] `Measure Cold App Launch Time <= 5000ms`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[5. Security Testing] `Verify Protected Guest Restrictions & No Leaked Secrets`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[6. API Testing] `Submit Medium Preset Prediction to Flask /api/predict`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[7. Database Testing] `Verify Firestore Offline Fallback Local Session History`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[8. Accessibility Testing] `Inspect Compose ContentDescriptions & Touch Targets`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[9. Mobile-Specific Testing] `Test Back Navigation & Background/Foreground Resume`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[10. Regression Testing] `Verify PLGA 50:50 Ratio & Time <= 1.0d Validation Error`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[11. End-to-End (E2E) Testing] `Complete Mobile Flow: Launch -> Guest -> Predict -> Results -> History`:** NOT EXECUTED — adb devices: 0 connected; Appium server unreachable at http://127.0.0.1:4723 (fetch failed)
- **[Build & Artifact Verification] `Android Production Release Signing (APK/AAB)`:** Release signing keystore not configured; only unsigned development debug APK built
