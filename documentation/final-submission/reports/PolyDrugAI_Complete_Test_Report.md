# PolyDrug AI — Complete Automated Verification & Test Report

- **Repository:** `AKAVYASREE68/PolyDrugAI` (`main` @ `local-prepush`)
- **Workflow Run:** `local-verification` | **Generated (UTC):** 2026-12-13 12:47:16 UTC
- **Overall Workflow Status:** **PASSED**

## Executive Totals

| Metric | Value |
|---|---:|
| Total Test Records | 97 |
| Passed | 90 |
| Failed | 0 |
| Skipped | 0 |
| Not Executed | 7 |
| Pass Percentage (of Executed) | 100.00% |

## Suite Summary

| Suite | Total | Passed | Failed | Skipped | Not Executed |
|---|---:|---:|---:|---:|---:|
| Backend Tests | 24 | 24 | 0 | 0 | 0 |
| Frontend Tests | 12 | 12 | 0 | 0 | 0 |
| Android Tests | 17 | 17 | 0 | 0 | 0 |
| Appium Tests | 5 | 0 | 0 | 0 | 5 |
| Selenium Tests | 6 | 5 | 0 | 0 | 1 |
| Security Tests | 11 | 11 | 0 | 0 | 0 |
| SAST Results | 6 | 6 | 0 | 0 | 0 |
| DAST Results | 10 | 10 | 0 | 0 | 0 |
| Load Test Results | 1 | 1 | 0 | 0 | 0 |
| Build Results | 5 | 4 | 0 | 0 | 1 |

## Controlled Local Load Benchmark

- **Target:** `in_process_local_wsgi_server` (`concurrency=4`)
- **Requests:** 40 (40 ok, 0 failed, 0.0% err)
- **Latency (ms):** Avg `23.333` | Median `23.623` | P95 `32.066` | P99 `34.381`
- **Throughput:** `159.01 RPS`

## Failed Tests

- Zero failed or errored tests.

## Infrastructure Items Marked NOT EXECUTED (Honest Reporting)

- **[Appium Native Android UI] `test_appium_app_launch`:** No online Android emulator/physical device connected (adb error: Command '['C:\\Users\\kavya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe', 'devices']' timed out after 10 seconds); Appium server not running (Server unreachable at http://127.0.0.1:4723: <urlopen error [WinError 10061] No connection could be made because the target machine actively refused it>)
- **[Appium Native Android UI] `test_appium_login_screen_renders`:** No online Android emulator/physical device connected (adb error: Command '['C:\\Users\\kavya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe', 'devices']' timed out after 10 seconds); Appium server not running (Server unreachable at http://127.0.0.1:4723: <urlopen error [WinError 10061] No connection could be made because the target machine actively refused it>)
- **[Appium Native Android UI] `test_appium_guest_explorer_navigation`:** No online Android emulator/physical device connected (adb error: Command '['C:\\Users\\kavya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe', 'devices']' timed out after 10 seconds); Appium server not running (Server unreachable at http://127.0.0.1:4723: <urlopen error [WinError 10061] No connection could be made because the target machine actively refused it>)
- **[Appium Native Android UI] `test_appium_navigation_tabs`:** No online Android emulator/physical device connected (adb error: Command '['C:\\Users\\kavya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe', 'devices']' timed out after 10 seconds); Appium server not running (Server unreachable at http://127.0.0.1:4723: <urlopen error [WinError 10061] No connection could be made because the target machine actively refused it>)
- **[Appium Native Android UI] `test_appium_form_validation_and_prediction_workflow`:** No online Android emulator/physical device connected (adb error: Command '['C:\\Users\\kavya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe', 'devices']' timed out after 10 seconds); Appium server not running (Server unreachable at http://127.0.0.1:4723: <urlopen error [WinError 10061] No connection could be made because the target machine actively refused it>)
- **[Selenium WebDriver] `Selenium WebDriver Browser Suite`:** NOT EXECUTED — Browser E2E executed with Playwright Chromium engine instead; Selenium WebDriver Grid not configured.
- **[Build & Artifact Verification] `Android Production Release Signing (APK/AAB)`:** Release signing keystore not configured; only unsigned development debug APK built
