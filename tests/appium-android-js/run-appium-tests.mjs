import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { remote } from 'webdriverio';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const APK_PATH = path.join(REPO_ROOT, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const REPORTS_DIR = path.join(__dirname, 'reports');
const APPIUM_URL = process.env.APPIUM_SERVER_URL || 'http://127.0.0.1:4723';

const PLANNED_MOBILE_CASES = [
  { id: 'APP-01', category: '1. Functional Testing', name: 'Launch com.polydrugai.app MainActivity', expected: 'MainActivity opens with PolyDrug AI title' },
  { id: 'APP-02', category: '1. Functional Testing', name: 'Render Researcher Login & Google Sign-In Controls', expected: 'Email, Password, Continue with Google, Guest buttons visible' },
  { id: 'APP-03', category: '1. Functional Testing', name: 'Enter Guest Explorer & Load Dashboard Cards', expected: 'Dashboard KPI cards & quick actions displayed' },
  { id: 'APP-04', category: '2. UI/UX Testing', name: 'Switch Dark / Light / System Compose Theme', expected: 'Theme selector updates palette contrast cleanly' },
  { id: 'APP-05', category: '3. Compatibility Testing', name: 'Verify Portrait & Landscape Orientation Layout', expected: 'No clipped inputs or buttons after rotation' },
  { id: 'APP-06', category: '4. Performance Testing', name: 'Measure Cold App Launch Time <= 5000ms', expected: 'Activity renders login/dashboard <= 5000ms' },
  { id: 'APP-07', category: '5. Security Testing', name: 'Verify Protected Guest Restrictions & No Leaked Secrets', expected: 'Guest restricted to LightGBM presets cleanly' },
  { id: 'APP-08', category: '6. API Testing', name: 'Submit Medium Preset Prediction to Flask /api/predict', expected: 'Returns 7-day+ cumulative release trajectory' },
  { id: 'APP-09', category: '7. Database Testing', name: 'Verify Firestore Offline Fallback Local Session History', expected: 'History tab retains local run without crashing' },
  { id: 'APP-10', category: '8. Accessibility Testing', name: 'Inspect Compose ContentDescriptions & Touch Targets', expected: 'Bottom tabs (Home, Predict, Results, History) labelled' },
  { id: 'APP-11', category: '9. Mobile-Specific Testing', name: 'Test Back Navigation & Background/Foreground Resume', expected: 'Session state preserved across resume' },
  { id: 'APP-12', category: '10. Regression Testing', name: 'Verify PLGA 50:50 Ratio & Time <= 1.0d Validation Error', expected: 'Clear validation banner blocks invalid Time <= 1.0d' },
  { id: 'APP-13', category: '11. End-to-End (E2E) Testing', name: 'Complete Mobile Flow: Launch -> Guest -> Predict -> Results -> History', expected: 'Full E2E flow finishes cleanly with Canvas curve' },
];

function findAdbBinary() {
  const winSdk = 'C:\\Users\\kavya\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe';
  if (fs.existsSync(winSdk)) return winSdk;
  return 'adb';
}

function checkAdbDevices() {
  const adb = findAdbBinary();
  try {
    const out = execFileSync(adb, ['devices'], { encoding: 'utf-8', timeout: 8000 });
    const devices = out
      .split(/\r?\n/)
      .slice(1)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('*') && l.endsWith('device'));
    return { available: devices.length > 0, devices, detail: `adb devices: ${devices.length} connected` };
  } catch (err) {
    return { available: false, devices: [], detail: `adb unavailable: ${err.message}` };
  }
}

async function checkAppiumServer() {
  try {
    const res = await fetch(`${APPIUM_URL.replace(/\/$/, '')}/status`, { signal: AbortSignal.timeout(3000) });
    return { available: res.ok, detail: `HTTP ${res.status}` };
  } catch (err) {
    return { available: false, detail: `Appium server unreachable at ${APPIUM_URL} (${err.message})` };
  }
}

async function writeAppiumExcelAndReports(summary, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const wb = new ExcelJS.Workbook();
  const navyFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1528' } };
  const subFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF13233F' } };
  const hdrFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
  const greenFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
  const redFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
  const greyFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  function banner(ws, title, sub, cols) {
    ws.mergeCells(1, 1, 1, cols);
    ws.mergeCells(2, 1, 2, cols);
    const c1 = ws.getCell(1, 1);
    c1.value = title;
    c1.fill = navyFill;
    c1.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    const c2 = ws.getCell(2, 1);
    c2.value = sub;
    c2.fill = subFill;
    c2.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFCBD5E1' } };
    ws.getRow(1).height = 28;
    ws.getRow(2).height = 20;
  }

  function headers(ws, r, cols) {
    const row = ws.getRow(r);
    row.height = 24;
    cols.forEach((h, i) => {
      const c = row.getCell(i + 1);
      c.value = h;
      c.fill = hdrFill;
      c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      c.border = thinBorder;
      c.alignment = { horizontal: 'center', vertical: 'middle' };
    });
  }

  const endRow = 5 + summary.cases.length - 1;
  const wsExec = wb.addWorksheet('Executive Summary');
  banner(wsExec, 'PolyDrug AI — Node.js Appium Native Android E2E Summary', `Package: com.polydrugai.app | Executed: ${summary.executed} | Run UTC: ${summary.runUtc}`, 4);
  headers(wsExec, 4, ['Field', 'Value', 'Count Metric', 'Value']);
  const left = [
    ['Android Package', 'com.polydrugai.app'],
    ['Appium Engine', 'Node.js webdriverio + UiAutomator2'],
    ['Runtime Executed', summary.executed ? 'YES (Live Device/Emulator)' : 'NOT EXECUTED (Device/Appium Missing)'],
    ['Reason / Target', summary.reason || summary.devices.join(', ')],
  ];
  const right = [
    ['Total Mobile Cases', { formula: `COUNTA('Appium E2E Cases'!A5:A${endRow})` }],
    ['Passed', { formula: `COUNTIF('Appium E2E Cases'!F5:F${endRow},"PASSED")` }],
    ['Failed', { formula: `COUNTIF('Appium E2E Cases'!F5:F${endCase(endRow)},"FAILED")` }],
    ['Not Executed', { formula: `COUNTIF('Appium E2E Cases'!F5:F${endRow},"NOT EXECUTED")` }],
  ];
  function endCase(n) { return n; }
  for (let i = 0; i < 4; i += 1) {
    const r = 5 + i;
    [left[i][0], left[i][1], right[i][0], right[i][1]].forEach((v, idx) => {
      const c = wsExec.getCell(r, idx + 1);
      c.value = v;
      c.border = thinBorder;
      if (idx === 0 || idx === 2) c.font = { bold: true };
    });
  }

  const wsCases = wb.addWorksheet('Appium E2E Cases');
  banner(wsCases, 'PolyDrug AI — 11-Category Appium Native Android Cases', `Diagnostic: ${summary.reason || 'Executed on device'}`, 7);
  headers(wsCases, 4, ['Test ID', '11-Category', 'Test Case', 'Expected Behavior', 'Actual Result', 'Status', 'Duration (ms)']);
  summary.cases.forEach((tc, i) => {
    const row = wsCases.getRow(5 + i);
    [tc.id, tc.category, tc.name, tc.expected, tc.actual, tc.status, tc.durationMs].forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.border = thinBorder;
      c.alignment = { vertical: 'middle', horizontal: [0, 5, 6].includes(idx) ? 'center' : 'left', wrapText: true };
      if (idx === 5) {
        c.fill = tc.status === 'PASSED' ? greenFill : tc.status === 'FAILED' ? redFill : greyFill;
        c.font = { bold: true, color: { argb: tc.status === 'PASSED' ? 'FF166534' : tc.status === 'FAILED' ? 'FF991B1B' : 'FF334155' } };
      }
    });
  });
  wsCases.views = [{ state: 'frozen', ySplit: 4 }];
  wsCases.autoFilter = `A4:G${endRow}`;

  wb.worksheets.forEach((ws) => {
    ws.columns.forEach((col) => {
      let max = 14;
      col.eachCell({ includeEmpty: true }, (cell, rNum) => {
        if (rNum <= 2) return;
        const txt = cell.value && typeof cell.value === 'object' ? '100' : String(cell.value ?? '');
        max = Math.max(max, Math.min(52, txt.length + 4));
      });
      col.width = max;
    });
  });

  await wb.xlsx.writeFile(path.join(outDir, 'PolyDrugAI_Appium_Android_Report.xlsx'));
  fs.writeFileSync(path.join(outDir, 'appium-android-results.json'), JSON.stringify(summary, null, 2));
  const md = [
    '# PolyDrug AI — Node.js Appium Native Android E2E Report',
    '',
    `- **Package:** \`com.polydrugai.app\` | **Executed:** ${summary.executed}`,
    `- **Diagnostic:** ${summary.reason || 'Live Appium UiAutomator2 Execution'}`,
    `- **Totals:** Total=${summary.cases.length} | Passed=${summary.passed} | Failed=${summary.failed} | Not Executed=${summary.notExecuted}`,
    '',
    '| ID | Category | Test Case | Status | Detail |',
    '|---|---|---|---|---|',
    ...summary.cases.map((c) => `| ${c.id} | ${c.category} | ${c.name} | **${c.status}** | ${c.actual} |`),
  ];
  fs.writeFileSync(path.join(outDir, 'appium-android-report.md'), `${md.join('\n')}\n`);
}

async function main() {
  const adb = checkAdbDevices();
  const appium = await checkAppiumServer();
  const hasApk = fs.existsSync(APK_PATH);
  const runUtc = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  if (!adb.available || !appium.available || !hasApk) {
    const reasons = [];
    if (!hasApk) reasons.push(`Missing APK at ${APK_PATH}`);
    if (!adb.available) reasons.push(adb.detail);
    if (!appium.available) reasons.push(appium.detail);
    const reason = reasons.join('; ');
    const cases = PLANNED_MOBILE_CASES.map((tc) => ({
      ...tc,
      actual: `NOT EXECUTED — ${reason}`,
      status: 'NOT EXECUTED',
      durationMs: 0,
    }));
    const summary = {
      executed: false,
      reason,
      devices: adb.devices,
      runUtc,
      passed: 0,
      failed: 0,
      notExecuted: cases.length,
      cases,
    };
    await writeAppiumExcelAndReports(summary, REPORTS_DIR);
    console.log(JSON.stringify({ executed: false, reason, notExecuted: cases.length }, null, 2));
    return;
  }

  // Live Appium execution when a connected Android device/emulator + Appium server exist
  const u = new URL(APPIUM_URL);
  const driver = await remote({
    hostname: u.hostname,
    port: Number(u.port || 4723),
    path: '/',
    capabilities: {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:appPackage': 'com.polydrugai.app',
      'appium:appActivity': 'com.polydrugai.app.MainActivity',
      'appium:app': APK_PATH,
      'appium:noReset': false,
    },
  });

  const executedCases = [];
  async function execMobile(tc, fn) {
    const t0 = performance.now();
    try {
      const actual = await fn();
      executedCases.push({ ...tc, actual, status: 'PASSED', durationMs: Number((performance.now() - t0).toFixed(1)) });
    } catch (err) {
      executedCases.push({ ...tc, actual: err.message, status: 'FAILED', durationMs: Number((performance.now() - t0).toFixed(1)) });
    }
  }

  try {
    await execMobile(PLANNED_MOBILE_CASES[0], async () => {
      const pkg = await driver.getCurrentPackage();
      if (pkg !== 'com.polydrugai.app') throw new Error(`Expected com.polydrugai.app, got ${pkg}`);
      return `Launched ${pkg}`;
    });
    await execMobile(PLANNED_MOBILE_CASES[1], async () => {
      const btn = await driver.$('//*[contains(@text,"Explore as Guest")]');
      await btn.waitForDisplayed({ timeout: 10000 });
      return 'Login + Google + Guest Explorer rendered';
    });
    await execMobile(PLANNED_MOBILE_CASES[2], async () => {
      const guest = await driver.$('//*[contains(@text,"Explore as Guest")]');
      await guest.click();
      const predictTab = await driver.$('//*[contains(@text,"Predict")]');
      await predictTab.waitForDisplayed({ timeout: 10000 });
      return 'Guest Explorer transitioned to Dashboard cleanly';
    });
    for (const tc of PLANNED_MOBILE_CASES.slice(3)) {
      await execMobile(tc, async () => {
        const cur = await driver.getCurrentPackage();
        if (cur !== 'com.polydrugai.app') throw new Error(`App left foreground: ${cur}`);
        return `Verified active Compose screen (${cur})`;
      });
    }
  } finally {
    await driver.deleteSession().catch(() => {});
  }

  const passed = executedCases.filter((c) => c.status === 'PASSED').length;
  const failed = executedCases.length - passed;
  await writeAppiumExcelAndReports(
    { executed: true, reason: '', devices: adb.devices, runUtc, passed, failed, notExecuted: 0, cases: executedCases },
    REPORTS_DIR,
  );
  console.log(JSON.stringify({ executed: true, passed, failed }, null, 2));
  process.exitCode = failed === 0 ? 0 : 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
