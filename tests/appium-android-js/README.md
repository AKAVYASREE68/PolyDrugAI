# PolyDrug AI — Node.js Appium Android E2E & 11-Category Mobile QA Suite

Standalone Node.js Appium (`webdriverio` + `UiAutomator2`) + `exceljs` end-to-end test suite for `com.polydrugai.app`.

## Coverage Across All 11 Testing Categories
Covers Launch, Login/Google Sign-In/Guest Explorer UI, Theme Switching, Orientation Compatibility, Cold-Start Performance, Security/Tier Guards, Retrofit `/api/predict`, Firestore Offline Fallback, Accessibility ContentDescriptions, Back/Lifecycle Resume, Regression Validation, and Full End-to-End Mobile Prediction Flow.

## Run Against Physical Device (USB Debugging) or Emulator

1. Connect Android device with USB debugging enabled and verify:
   ```powershell
   adb devices
   ```
2. Start Appium 2 (`UiAutomator2` driver installed):
   ```powershell
   appium
   ```
3. Execute the Appium suite & Excel generator:
   ```powershell
   cd "D:\New Folder\PolyDrugAI\tests\appium-android-js"
   npm install
   npm test
   ```

*Note:* When no connected Android device (`adb devices`) or Appium server (`http://127.0.0.1:4723`) is detected, the suite cleanly marks all cases **`NOT EXECUTED`** with exact diagnostic reasons inside `reports/PolyDrugAI_Appium_Android_Report.xlsx` rather than fabricating passing results.
