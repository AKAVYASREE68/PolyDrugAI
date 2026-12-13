const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const AppiumExcelReporter = require('./reporters/excelReporter');
const { APK_PATH, defaultCapabilities, appiumServerConfig } = require('./config/caps');

const runSplashAndAuthSpec = require('./tests/auth-splash.spec');
const runDashboardNavigationSpec = require('./tests/dashboard-navigation.spec');
const runPredictionInputsSpec = require('./tests/prediction-inputs.spec');
const runReleaseResultsSpec = require('./tests/release-results.spec');
const runComparisonModelsSpec = require('./tests/comparison-models.spec');
const runHistoryReportsSpec = require('./tests/history-reports.spec');
const runMobileE2ESpec = require('./tests/mobile-e2e.spec');

function checkAdbDevices() {
  const winAdb = 'C:\\Users\\kavya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe';
  const adb = fs.existsSync(winAdb) ? winAdb : 'adb';
  try {
    const out = execFileSync(adb, ['devices'], { encoding: 'utf-8', timeout: 8000 });
    const online = out
      .split(/\r?\n/)
      .slice(1)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('*') && l.endsWith('device'));
    return { ready: online.length > 0, detail: `adb devices: ${online.length} connected` };
  } catch (err) {
    return { ready: false, detail: `adb unavailable (${err.message})` };
  }
}

async function checkAppiumServer() {
  const url = `http://${appiumServerConfig.hostname}:${appiumServerConfig.port}/status`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return { ready: res.ok, detail: `Appium status HTTP ${res.status}` };
  } catch (err) {
    return { ready: false, detail: `Appium server unreachable at ${url} (${err.message})` };
  }
}

async function main() {
  console.log('===========================================================');
  console.log('   PolyDrug AI Appium Native Android E2E Automation Runner');
  console.log('===========================================================');

  const reporter = new AppiumExcelReporter(path.join(__dirname, 'Appium_Android_Test_Report.xlsx'));
  let driver = null;
  let reason = '';

  const adbStatus = checkAdbDevices();
  const appiumStatus = await checkAppiumServer();
  const hasApk = fs.existsSync(APK_PATH);

  if (hasApk && adbStatus.ready && appiumStatus.ready) {
    try {
      const { remote } = require('webdriverio');
      driver = await remote({ ...appiumServerConfig, capabilities: defaultCapabilities });
      console.log('[Runner] Connected to live Android UiAutomator2 session!');
    } catch (err) {
      reason = `Appium session start failed: ${err.message}`;
    }
  } else {
    const gaps = [];
    if (!hasApk) gaps.push(`APK missing at ${APK_PATH}`);
    if (!adbStatus.ready) gaps.push(adbStatus.detail);
    if (!appiumStatus.ready) gaps.push(appiumStatus.detail);
    reason = `NOT EXECUTED — ${gaps.join('; ')}`;
  }

  reporter.setRuntimeReason(reason || 'Live Appium UiAutomator2 Android Execution');

  try {
    await runSplashAndAuthSpec(driver, reporter, reason);
    await runDashboardNavigationSpec(driver, reporter, reason);
    await runPredictionInputsSpec(driver, reporter, reason);
    await runReleaseResultsSpec(driver, reporter, reason);
    await runComparisonModelsSpec(driver, reporter, reason);
    await runHistoryReportsSpec(driver, reporter, reason);
    await runMobileE2ESpec(driver, reporter, reason);
  } finally {
    if (driver && typeof driver.deleteSession === 'function') {
      await driver.deleteSession().catch(() => {});
    }
  }

  const summary = await reporter.generateReport();
  console.log('Appium Report Summary:', JSON.stringify(summary));
  if (summary.failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[Runner] Fatal Error:', err);
  process.exit(1);
});
