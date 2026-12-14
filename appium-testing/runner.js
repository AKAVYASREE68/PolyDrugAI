const fs = require('fs');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const AppiumExcelReporter = require('./reporters/excelReporter');
const {
  APP_PACKAGE,
  resolveAdbExe,
  getApkDetails,
  detectConnectedDevice,
  buildCapabilities,
  appiumServerConfig,
} = require('./config/caps');

const runSplashAndAuthSpec = require('./tests/auth-splash.spec');
const runDashboardNavigationSpec = require('./tests/dashboard-navigation.spec');
const runPredictionInputsSpec = require('./tests/prediction-inputs.spec');
const runReleaseResultsSpec = require('./tests/release-results.spec');
const runComparisonModelsSpec = require('./tests/comparison-models.spec');
const runHistoryReportsSpec = require('./tests/history-reports.spec');
const runMobileE2ESpec = require('./tests/mobile-e2e.spec');

async function checkAppiumServer() {
  const url = `http://${appiumServerConfig.hostname}:${appiumServerConfig.port}/status`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    return { ready: res.ok, url, detail: `Appium status HTTP ${res.status}` };
  } catch (err) {
    return { ready: false, url, detail: `Appium server unreachable at ${url} (${err.message})` };
  }
}

const REPO_ROOT = path.resolve(__dirname, '..');

function resolvePythonExe() {
  const winVenv = path.join(REPO_ROOT, '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(winVenv)) return winVenv;
  const nixVenv = path.join(REPO_ROOT, '.venv', 'bin', 'python');
  if (fs.existsSync(nixVenv)) return nixVenv;
  return process.platform === 'win32' ? 'python' : 'python3';
}

function startLocalFlaskOnPort(port = 5000) {
  const py = resolvePythonExe();
  const code = `
import sys
from werkzeug.serving import make_server
sys.path.insert(0, r'${REPO_ROOT.replace(/\\/g, '\\\\')}')
from backend.app import create_app
app = create_app()
app.config['TESTING'] = True
srv = make_server('0.0.0.0', ${Number(port)}, app, threaded=True)
print(f'FLASK_PORT={srv.server_port}', flush=True)
srv.serve_forever()
`;
  return new Promise((resolve, reject) => {
    const proc = spawn(py, ['-c', code], { cwd: REPO_ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error(`Timed out starting local Flask ML backend: ${err}`));
    }, 35000);
    proc.stdout.on('data', (chunk) => {
      out += chunk.toString();
      if (/FLASK_PORT=\d+/.test(out)) {
        clearTimeout(timer);
        resolve(proc);
      }
    });
    proc.stderr.on('data', (chunk) => {
      err += chunk.toString();
    });
    proc.on('exit', (c) => {
      clearTimeout(timer);
      reject(new Error(`Local Flask exited early (${c}): ${err}`));
    });
  });
}

async function startLocalAppiumServer(port, logPath) {
  const appiumEntry = path.join(__dirname, 'node_modules', 'appium', 'index.js');
  if (!fs.existsSync(appiumEntry)) {
    throw new Error(`Appium entry not found at ${appiumEntry}`);
  }
  const proc = spawn(
    process.execPath,
    [appiumEntry, '--base-path', '/', '--port', String(port), '--log', logPath],
    { cwd: __dirname, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let errOut = '';
  proc.stderr.on('data', (d) => {
    errOut += d.toString();
  });
  for (let i = 0; i < 30; i += 1) {
    await new Promise((r) => setTimeout(r, 1000));
    if (proc.exitCode !== null) {
      throw new Error(`Appium exited early (${proc.exitCode}): ${errOut}`);
    }
    const st = await checkAppiumServer();
    if (st.ready) return proc;
  }
  proc.kill();
  throw new Error(`Timed out waiting for Appium /status: ${errOut}`);
}

async function checkLocalBackendHealth(port = 5000) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return { ready: false, detail: `Backend /api/health HTTP ${res.status}` };
    const data = await res.json();
    return { ready: true, detail: `Flask ${data.models_loaded}/${data.total_models} ML models ready` };
  } catch (err) {
    return { ready: false, detail: `Local backend unreachable on :${port} (${err.message})` };
  }
}

async function main() {
  const strict = process.argv.includes('--strict') || process.env.APPIUM_STRICT === '1';
  const startBackend = process.argv.includes('--with-backend') || process.env.START_LOCAL_BACKEND === '1';
  const startAppium = process.argv.includes('--with-appium') || process.env.START_LOCAL_APPIUM === '1';
  const logsDir = path.join(__dirname, 'logs');
  fs.mkdirSync(logsDir, { recursive: true });
  const appiumLogPath = path.join(logsDir, 'appium-server.log');

  console.log('===========================================================');
  console.log('   PolyDrug AI Appium Native Android E2E Automation Runner');
  console.log('===========================================================');

  const reporter = new AppiumExcelReporter(path.join(__dirname, 'Appium_Android_Test_Report.xlsx'));
  const adbExe = resolveAdbExe();
  const apkDetails = getApkDetails();
  const devStatus = detectConnectedDevice(adbExe);
  let appiumStatus = await checkAppiumServer();

  let appiumProc = null;
  if (!appiumStatus.ready && startAppium && devStatus.ready) {
    try {
      console.log(`[Runner] Starting Appium server on 127.0.0.1:${appiumServerConfig.port}...`);
      appiumProc = await startLocalAppiumServer(appiumServerConfig.port, appiumLogPath);
      appiumStatus = await checkAppiumServer();
    } catch (err) {
      appiumStatus = { ready: false, url: appiumStatus.url, detail: err.message };
    }
  }

  let flaskProc = null;
  let backendStatus = await checkLocalBackendHealth(5000);
  if (!backendStatus.ready && startBackend && devStatus.ready) {
    try {
      console.log('[Runner] Starting isolated local Flask ML API on 0.0.0.0:5000...');
      flaskProc = await startLocalFlaskOnPort(5000);
      backendStatus = await checkLocalBackendHealth(5000);
    } catch (err) {
      backendStatus = { ready: false, detail: err.message };
    }
  }

  let driver = null;
  let infraState = { blocked: false, reason: '' };
  let sessionInfo = {};

  if (devStatus.ready) {
    try {
      execFileSync(adbExe, ['-s', devStatus.udid, 'shell', 'settings', 'put', 'global', 'anr_show_background', '0'], { timeout: 5000 });
      execFileSync(adbExe, ['-s', devStatus.udid, 'shell', 'settings', 'put', 'global', 'window_animation_scale', '0'], { timeout: 5000 });
      execFileSync(adbExe, ['-s', devStatus.udid, 'shell', 'settings', 'put', 'global', 'transition_animation_scale', '0'], { timeout: 5000 });
      execFileSync(adbExe, ['-s', devStatus.udid, 'shell', 'settings', 'put', 'global', 'animator_duration_scale', '0'], { timeout: 5000 });
      execFileSync(adbExe, ['-s', devStatus.udid, 'shell', 'am', 'force-stop', 'com.google.android.apps.nexuslauncher'], { timeout: 5000 });
    } catch {
      // Ignore on locked non-emulator devices
    }
    try {
      execFileSync(adbExe, ['-s', devStatus.udid, 'logcat', '-c'], { timeout: 5000 });
    } catch {
      // Ignore if logcat clear is unsupported
    }
    try {
      execFileSync(adbExe, ['-s', devStatus.udid, 'reverse', 'tcp:5000', 'tcp:5000'], { timeout: 5000 });
    } catch {
      // 10.0.2.2 also works directly on emulator even if adb reverse isn't needed
    }
  }

  if (apkDetails.exists && devStatus.ready && appiumStatus.ready) {
    try {
      const caps = buildCapabilities({
        udid: devStatus.udid,
        platformVersion: devStatus.deviceInfo.androidVersion || '14',
      });
      const { remote } = require('webdriverio');
      driver = await remote({ ...appiumServerConfig, capabilities: caps });
      await driver.updateSettings({ waitForIdleTimeout: 0, actionAcknowledgmentTimeout: 0 }).catch(() => {});
      for (let guard = 0; guard < 3; guard += 1) {
        const curPkg = await driver.getCurrentPackage().catch(() => '');
        if (curPkg === APP_PACKAGE) break;
        const closeBtn = await driver.$('//*[contains(@text,"Close app") or contains(@text,"Wait")]');
        if (await closeBtn.isDisplayed().catch(() => false)) {
          await closeBtn.click().catch(() => {});
        }
        await driver.activateApp(APP_PACKAGE).catch(() => {});
        await new Promise((r) => setTimeout(r, 1500));
      }
      await driver.waitUntil(
        async () => (await driver.getCurrentPackage().catch(() => '')) === APP_PACKAGE,
        {
          timeout: 15000,
          interval: 500,
          timeoutMsg: `Expected ${APP_PACKAGE} to be in foreground after launch`,
        },
      );
      sessionInfo = {
        sessionId: driver.sessionId,
        serverUrl: appiumStatus.url,
        automationName: 'UiAutomator2',
      };
      infraState = { blocked: false, reason: `Live UiAutomator2 session on ${devStatus.udid}` };
      console.log(`[Runner] Connected live session ${driver.sessionId} (${devStatus.detail})`);
    } catch (err) {
      infraState = { blocked: true, reason: `BLOCKED — Appium session creation failed: ${err.message}` };
    }
  } else {
    const gaps = [];
    if (!apkDetails.exists) gaps.push(`APK missing at ${apkDetails.path}`);
    if (!devStatus.ready) gaps.push(devStatus.detail);
    if (!appiumStatus.ready) gaps.push(appiumStatus.detail);
    const hasPartialSetup = apkDetails.exists && devStatus.ready && !appiumStatus.ready;
    infraState = {
      blocked: hasPartialSetup,
      reason: `${hasPartialSetup ? 'BLOCKED' : 'NOT EXECUTED'} — ${gaps.join('; ')}`,
    };
  }

  const logcatPath = path.join(logsDir, 'logcat.txt');
  reporter.setDiagnostics({
    runtimeStatus: infraState.reason,
    deviceInfo: devStatus.deviceInfo,
    apkDetails,
    sessionInfo,
    backendInfo: backendStatus,
    logcatPath: devStatus.ready ? 'logs/logcat.txt' : '',
    appiumLogPath: fs.existsSync(appiumLogPath) ? 'logs/appium-server.log' : '',
  });

  try {
    await runSplashAndAuthSpec(driver, reporter, infraState);
    await runDashboardNavigationSpec(driver, reporter, infraState);
    await runPredictionInputsSpec(driver, reporter, infraState);
    await runReleaseResultsSpec(driver, reporter, infraState);
    await runComparisonModelsSpec(driver, reporter, infraState);
    await runHistoryReportsSpec(driver, reporter, infraState);
    await runMobileE2ESpec(driver, reporter, infraState);
  } finally {
    if (devStatus.ready) {
      try {
        const lc = execFileSync(adbExe, ['-s', devStatus.udid, 'logcat', '-d', '-t', '1000', `${APP_PACKAGE}:V`, '*:W'], {
          encoding: 'utf-8',
          timeout: 8000,
          maxBuffer: 1024 * 1024 * 5,
        });
        fs.writeFileSync(logcatPath, lc, 'utf-8');
      } catch (e) {
        fs.writeFileSync(logcatPath, `Unable to capture logcat: ${e.message}\n`, 'utf-8');
      }
    }
    if (driver && typeof driver.deleteSession === 'function') {
      await driver.deleteSession().catch(() => {});
    }
    if (flaskProc) {
      flaskProc.kill();
    }
    if (appiumProc) {
      appiumProc.kill();
    }
  }

  const summary = await reporter.generateReport();
  console.log('Appium Report Summary:', JSON.stringify(summary));
  if (summary.failed > 0 || (strict && (summary.blocked > 0 || summary.notExecuted > 0))) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[Runner] Fatal Error:', err);
  process.exit(1);
});
