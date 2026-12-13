# PolyDrug AI — Node.js Appium Native Android Automation Suite

Mirrors the modular Appium structure (`config/caps.js`, `reporters/excelReporter.js`, `tests/*.spec.js`, `runner.js`) adapted to PolyDrug AI (`com.polydrugai.app`).

## Specs Covered (7 Modules / 15 Scenarios)
1. `tests/auth-splash.spec.js`
2. `tests/dashboard-navigation.spec.js`
3. `tests/prediction-inputs.spec.js`
4. `tests/release-results.spec.js`
5. `tests/comparison-models.spec.js`
6. `tests/history-reports.spec.js`
7. `tests/mobile-e2e.spec.js`

## Run on Real USB Device or Emulator
1. Connect Android phone with USB debugging (`adb devices`) and start Appium 2 (`appium`).
2. `cd appium-testing && npm install && node runner.js --device`

When no live device/emulator or Appium server is connected, `Appium_Android_Test_Report.xlsx` honestly records all cases as **`NOT EXECUTED`** with exact hardware diagnostics.
