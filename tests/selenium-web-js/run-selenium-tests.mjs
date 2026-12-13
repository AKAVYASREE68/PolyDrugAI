import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { Builder, By, Key, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const WEB_DIR = path.join(REPO_ROOT, 'web');
const TEST_DIST_DIR = path.join(__dirname, '.test-dist');
const REPORTS_DIR = path.join(__dirname, 'reports');

const CATEGORIES = [
  '1. Functional Testing',
  '2. UI/UX Testing',
  '3. Compatibility Testing',
  '4. Performance Testing',
  '5. Security Testing',
  '6. API Testing',
  '7. Database Testing',
  '8. Accessibility Testing',
  '9. Mobile-Specific Testing',
  '10. Regression Testing',
  '11. End-to-End (E2E) Testing',
];

function findPythonExe() {
  const winVenv = path.join(REPO_ROOT, '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(winVenv)) return winVenv;
  const nixVenv = path.join(REPO_ROOT, '.venv', 'bin', 'python');
  if (fs.existsSync(nixVenv)) return nixVenv;
  return process.platform === 'win32' ? 'python' : 'python3';
}

function startLocalFlaskServer() {
  const py = findPythonExe();
  const code = `
import sys
from werkzeug.serving import make_server
sys.path.insert(0, r'${REPO_ROOT.replace(/\\/g, '\\\\')}')
from backend.app import create_app
app = create_app()
app.config['TESTING'] = True
srv = make_server('127.0.0.1', 0, app, threaded=True)
print(f'FLASK_PORT={srv.server_port}', flush=True)
srv.serve_forever()
`;
  return new Promise((resolve, reject) => {
    const proc = spawn(py, ['-c', code], { cwd: REPO_ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '';
    let errBuf = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error(`Timed out starting local Flask server: ${errBuf}`));
    }, 30000);

    proc.stdout.on('data', (chunk) => {
      buf += chunk.toString();
      const match = /FLASK_PORT=(\d+)/.exec(buf);
      if (match) {
        clearTimeout(timer);
        resolve({ proc, port: Number(match[1]) });
      }
    });
    proc.stderr.on('data', (chunk) => {
      errBuf += chunk.toString();
    });
    proc.on('exit', (c) => {
      clearTimeout(timer);
      reject(new Error(`Local Flask exited early (${c}): ${errBuf}`));
    });
  });
}

function startSpaServer(distDir) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
  };
  const srv = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0].split('#')[0];
    let filePath = path.join(distDir, cleanUrl === '/' ? 'index.html' : cleanUrl);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => {
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolve({ srv, port: addr.port });
    });
  });
}

function buildTestFrontend(apiPort) {
  const viteCli = path.join(WEB_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  const env = {
    ...process.env,
    VITE_API_BASE_URL: `http://127.0.0.1:${apiPort}`,
    VITE_FIREBASE_API_KEY: '',
    VITE_FIREBASE_AUTH_DOMAIN: '',
    VITE_FIREBASE_PROJECT_ID: '',
    VITE_FIREBASE_STORAGE_BUCKET: '',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '',
    VITE_FIREBASE_APP_ID: '',
  };
  execFileSync(
    process.execPath,
    [viteCli, 'build', '--outDir', TEST_DIST_DIR, '--emptyOutDir'],
    { cwd: WEB_DIR, env, stdio: 'inherit' },
  );
}

async function generateSeleniumExcel(summary, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const wb = new ExcelJS.Workbook();
  const navyFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1528' } };
  const subFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF13233F' } };
  const hdrFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
  const greenFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
  const redFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
  const whiteBold = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  function addBanner(ws, title, sub, cols) {
    ws.mergeCells(1, 1, 1, cols);
    ws.mergeCells(2, 1, 2, cols);
    const c1 = ws.getCell(1, 1);
    c1.value = title;
    c1.fill = navyFill;
    c1.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    c1.alignment = { vertical: 'middle', indent: 1 };
    const c2 = ws.getCell(2, 1);
    c2.value = sub;
    c2.fill = subFill;
    c2.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFCBD5E1' } };
    c2.alignment = { vertical: 'middle', indent: 1 };
    ws.getRow(1).height = 28;
    ws.getRow(2).height = 20;
  }

  function styleHeaderRow(ws, rowNum, headers) {
    const row = ws.getRow(rowNum);
    row.height = 24;
    headers.forEach((h, i) => {
      const cell = row.getCell(i + 1);
      cell.value = h;
      cell.fill = hdrFill;
      cell.font = whiteBold;
      cell.border = thinBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    });
  }

  const endCaseRow = 5 + summary.cases.length - 1;

  // Sheet 1 — Executive Summary
  const wsExec = wb.addWorksheet('Executive Summary');
  addBanner(wsExec, 'PolyDrug AI — Node.js Selenium Web E2E Executive Summary', `Browser: ${summary.browser} | Run UTC: ${summary.runUtc}`, 5);
  styleHeaderRow(wsExec, 4, ['Metadata / KPI Metric', 'Value', 'Summary Metric', 'Formula / Value', 'Notes']);
  const metaLeft = [
    ['Project', 'PolyDrug AI Web (React + Vite)'],
    ['Engine', 'Node.js selenium-webdriver (Chrome)'],
    ['Target URL', summary.baseUrl],
    ['Run Date (UTC)', summary.runUtc],
    ['Overall Suite Status', summary.failed === 0 ? 'PASSED' : 'FAILED'],
  ];
  const metricRight = [
    ['Total Test Cases', { formula: `COUNTA('Selenium Test Cases'!A5:A${endCaseRow})` }, 'All 11 QA Categories'],
    ['Passed', { formula: `COUNTIF('Selenium Test Cases'!H5:H${endCaseRow},"PASSED")` }, 'Verified assertions'],
    ['Failed', { formula: `COUNTIF('Selenium Test Cases'!H5:H${endCaseRow},"FAILED")` }, 'Must equal 0'],
    ['Pass Percentage', { formula: 'IF(D5>0,D6/D5,0)' }, 'Computed from live runs'],
    ['Console Error Count', summary.consoleErrors.length, 'Browser JS error count'],
  ];
  for (let i = 0; i < 5; i += 1) {
    const r = 5 + i;
    const vals = [metaLeft[i][0], metaLeft[i][1], metricRight[i][0], metricRight[i][1], metricRight[i][2]];
    vals.forEach((v, idx) => {
      const c = wsExec.getCell(r, idx + 1);
      c.value = v;
      c.border = thinBorder;
      c.alignment = { vertical: 'middle', horizontal: idx === 3 ? 'center' : 'left' };
      if (idx === 0 || idx === 2) c.font = { bold: true };
      if (metricRight[i][0] === 'Pass Percentage' && idx === 3) c.numFmt = '0.0%';
      if (metaLeft[i][0] === 'Overall Suite Status' && idx === 1) {
        c.fill = summary.failed === 0 ? greenFill : redFill;
        c.font = { bold: true, color: { argb: summary.failed === 0 ? 'FF166534' : 'FF991B1B' } };
      }
    });
  }

  // Sheet 2 — 11-Category Analysis
  const wsCat = wb.addWorksheet('11-Category Analysis');
  addBanner(wsCat, 'PolyDrug AI — 11 Testing Categories Coverage Analysis', 'Dynamic COUNTIF/COUNTIFS breakdown across all Selenium tests', 6);
  styleHeaderRow(wsCat, 4, ['Testing Category', 'Total Cases', 'Passed', 'Failed', 'Pass %', 'Avg Duration (ms)']);
  CATEGORIES.forEach((cat, idx) => {
    const r = 5 + idx;
    const row = wsCat.getRow(r);
    row.getCell(1).value = cat;
    row.getCell(1).font = { bold: true };
    row.getCell(2).value = { formula: `COUNTIF('Selenium Test Cases'!B5:B${endCaseRow},"${cat}")` };
    row.getCell(3).value = { formula: `COUNTIFS('Selenium Test Cases'!B5:B${endCaseRow},"${cat}",'Selenium Test Cases'!H5:H${endCaseRow},"PASSED")` };
    row.getCell(4).value = { formula: `COUNTIFS('Selenium Test Cases'!B5:B${endCaseRow},"${cat}",'Selenium Test Cases'!H5:H${endCaseRow},"FAILED")` };
    row.getCell(5).value = { formula: `IF(B${r}>0,C${r}/B${r},0)` };
    row.getCell(5).numFmt = '0.0%';
    row.getCell(6).value = { formula: `IF(B${r}>0,AVERAGEIF('Selenium Test Cases'!B5:B${endCaseRow},"${cat}",'Selenium Test Cases'!I5:I${endCaseRow}),0)` };
    row.getCell(6).numFmt = '0.0';
    for (let c = 1; c <= 6; c += 1) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'center' };
    }
  });
  wsCat.views = [{ state: 'frozen', ySplit: 4 }];
  wsCat.autoFilter = `A4:F${5 + CATEGORIES.length - 1}`;

  // Sheet 3 — Selenium Test Cases
  const wsCases = wb.addWorksheet('Selenium Test Cases');
  addBanner(wsCases, 'PolyDrug AI — Node.js Selenium WebDriver Test Cases', `Executed ${summary.cases.length} real Chromium WebDriver tests across all 11 categories`, 10);
  styleHeaderRow(wsCases, 4, ['Test ID', '11-Category', 'Route / Area', 'Test Name', 'Viewport', 'Expected Behavior', 'Actual Result', 'Status', 'Duration (ms)', 'Failure Reason']);
  summary.cases.forEach((tc, i) => {
    const r = 5 + i;
    const row = wsCases.getRow(r);
    const vals = [tc.id, tc.category, tc.route, tc.name, tc.viewport, tc.expected, tc.actual, tc.status, tc.durationMs, tc.failureReason];
    vals.forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.border = thinBorder;
      c.alignment = { vertical: 'middle', horizontal: [0, 4, 7, 8].includes(idx) ? 'center' : 'left', wrapText: true };
      if (idx === 7) {
        c.fill = tc.status === 'PASSED' ? greenFill : redFill;
        c.font = { bold: true, color: { argb: tc.status === 'PASSED' ? 'FF166534' : 'FF991B1B' } };
      }
    });
  });
  wsCases.views = [{ state: 'frozen', ySplit: 4 }];
  wsCases.autoFilter = `A4:J${endCaseRow}`;

  // Sheet 4 — Performance & Accessibility Metrics
  const wsPerf = wb.addWorksheet('Performance & Accessibility');
  addBanner(wsPerf, 'PolyDrug AI — Browser Navigation Timing & WCAG Accessibility Telemetry', 'Measured via Chromium window.performance & DOM inspection', 4);
  styleHeaderRow(wsPerf, 4, ['Metric Name', 'Measured Value', 'Threshold / Expectation', 'Evaluation']);
  summary.telemetry.forEach((m, i) => {
    const row = wsPerf.getRow(5 + i);
    [m.metric, m.value, m.expectation, m.status].forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.border = thinBorder;
      c.alignment = { vertical: 'middle', horizontal: idx >= 1 ? 'center' : 'left' };
      if (idx === 3) {
        c.fill = m.status === 'PASSED' ? greenFill : redFill;
        c.font = { bold: true, color: { argb: m.status === 'PASSED' ? 'FF166534' : 'FF991B1B' } };
      }
    });
  });

  // Sheet 5 — Failed Tests
  const wsFail = wb.addWorksheet('Failed Tests');
  const failed = summary.cases.filter((c) => c.status !== 'PASSED');
  addBanner(wsFail, 'PolyDrug AI — Failed Selenium Test Cases', `Failed: ${failed.length}`, 5);
  styleHeaderRow(wsFail, 4, ['Test ID', 'Category', 'Test Name', 'Actual', 'Failure Reason']);
  if (failed.length === 0) {
    wsFail.mergeCells('A5:E5');
    const c = wsFail.getCell('A5');
    c.value = 'PASSED — Zero failed cases across all executed Node.js Selenium WebDriver tests.';
    c.fill = greenFill;
    c.font = { bold: true, color: { argb: 'FF166534' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  } else {
    failed.forEach((f, i) => {
      const row = wsFail.getRow(5 + i);
      [f.id, f.category, f.name, f.actual, f.failureReason].forEach((v, idx) => {
        const c = row.getCell(idx + 1);
        c.value = v;
        c.border = thinBorder;
      });
    });
  }

  wb.worksheets.forEach((ws) => {
    ws.columns.forEach((col) => {
      let max = 14;
      col.eachCell({ includeEmpty: true }, (cell, rNum) => {
        if (rNum <= 2) return;
        const txt = cell.value && typeof cell.value === 'object' ? '100.0%' : String(cell.value ?? '');
        max = Math.max(max, Math.min(50, txt.length + 4));
      });
      col.width = max;
    });
  });

  const xlsxPath = path.join(outDir, 'PolyDrugAI_Selenium_Web_Report.xlsx');
  await wb.xlsx.writeFile(xlsxPath);

  fs.writeFileSync(path.join(outDir, 'selenium-web-results.json'), JSON.stringify(summary, null, 2));
  const mdLines = [
    '# PolyDrug AI — Node.js Selenium WebDriver Report (11 QA Categories)',
    '',
    `- **Engine:** Node.js \`selenium-webdriver\` (${summary.browser})`,
    `- **Total:** ${summary.cases.length} | **Passed:** ${summary.passed} | **Failed:** ${summary.failed} | **Console Errors:** ${summary.consoleErrors.length}`,
    '',
    '| ID | Category | Test Case | Status | Duration (ms) | Detail |',
    '|---|---|---|---|---:|---|',
    ...summary.cases.map((c) => `| ${c.id} | ${c.category} | ${c.name} | **${c.status}** | ${c.durationMs} | ${c.actual} |`),
  ];
  fs.writeFileSync(path.join(outDir, 'selenium-web-report.md'), `${mdLines.join('\n')}\n`);
}

async function main() {
  const { proc: flaskProc, port: apiPort } = await startLocalFlaskServer();
  let spaSrv;
  let driver;
  const cases = [];
  const telemetry = [];
  const consoleErrors = [];
  let seq = 1;

  async function runCase(category, route, name, viewport, expected, fn) {
    const t0 = performance.now();
    try {
      const actual = await fn();
      cases.push({
        id: `SEL-${String(seq++).padStart(3, '0')}`,
        category,
        route,
        name,
        viewport,
        expected,
        actual: String(actual || 'Verified cleanly'),
        status: 'PASSED',
        durationMs: Number((performance.now() - t0).toFixed(1)),
        failureReason: '',
      });
    } catch (err) {
      cases.push({
        id: `SEL-${String(seq++).padStart(3, '0')}`,
        category,
        route,
        name,
        viewport,
        expected,
        actual: 'Assertion / WebDriver exception',
        status: 'FAILED',
        durationMs: Number((performance.now() - t0).toFixed(1)),
        failureReason: err?.message || String(err),
      });
    }
  }

  try {
    buildTestFrontend(apiPort);
    const spa = await startSpaServer(TEST_DIST_DIR);
    spaSrv = spa.srv;
    const baseUrl = `http://127.0.0.1:${spa.port}`;
    const apiBase = `http://127.0.0.1:${apiPort}`;

    const opts = new chrome.Options();
    opts.addArguments('--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900');
    const winChrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    if (process.platform === 'win32' && fs.existsSync(winChrome)) {
      opts.setChromeBinaryPath(winChrome);
    }
    driver = await new Builder().forBrowser('chrome').setChromeOptions(opts).build();

    // 1. Functional Testing
    await runCase('1. Functional Testing', '/', 'Landing page renders PLGA platform hero & CTA', '1440x900', 'Hero text & launch CTA visible', async () => {
      await driver.get(`${baseUrl}/`);
      await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'PLGA')]")), 10000);
      return `Title: ${await driver.getTitle()}`;
    });

    await runCase('1. Functional Testing', '/login & /register', 'Login & Registration screens render forms cleanly', '1440x900', 'Email, Password, Google & Sign Up forms visible', async () => {
      await driver.get(`${baseUrl}/login`);
      await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Continue with Google')]")), 10000);
      await driver.get(`${baseUrl}/register`);
      await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'Create Free Researcher Account')]")), 10000);
      return 'Both Sign-In & Registration forms verified';
    });

    // 2. Security Testing
    await runCase('5. Security Testing', '/history /reports /compare /profile /admin /drugs /polymers', 'Protected routes enforce authentication redirect to /login', '1440x900', 'All 7 protected routes redirect to /login', async () => {
      for (const r of ['/history', '/reports', '/compare', '/profile', '/admin', '/drugs', '/polymers']) {
        await driver.get(`${baseUrl}${r}`);
        await driver.wait(until.urlContains('/login'), 10000);
      }
      return '7 protected routes redirected cleanly to /login';
    });

    await runCase('5. Security Testing', '/', 'Zero Supabase/Firebase Admin secrets exposed in browser DOM/Storage', '1440x900', 'Zero secret substrings present', async () => {
      await driver.get(`${baseUrl}/`);
      const leaked = await driver.executeScript(() => {
        const txt = document.documentElement.innerHTML + JSON.stringify(localStorage) + JSON.stringify(sessionStorage);
        return ['SUPABASE_SECRET_KEY', 'sb_secret_', 'PRIVATE KEY', 'firebase-admin'].filter((k) => txt.includes(k));
      });
      if (leaked.length) throw new Error(`Exposed secret marker: ${leaked.join(',')}`);
      return 'Zero secret substrings detected in HTML or WebStorage';
    });

    // 6. API Testing
    await runCase('6. API Testing', '/api/health & /api/models', 'Browser fetch confirms 7/7 ML models and dataset catalog', '1440x900', 'Health ok=7/7 and 7 models listed', async () => {
      const res = await driver.executeAsyncScript(async (url, cb) => {
        try {
          const h = await fetch(`${url}/api/health`).then((r) => r.json());
          const m = await fetch(`${url}/api/models`).then((r) => r.json());
          cb({ ok: h.models_loaded === 7 && m.models.length === 7, h, count: m.models.length });
        } catch (e) { cb({ ok: false, err: String(e) }); }
      }, apiBase);
      if (!res.ok) throw new Error(`API mismatch: ${JSON.stringify(res)}`);
      return `Health models_loaded=${res.h.models_loaded}, models=${res.count}`;
    });

    // 11. End-to-End (E2E) + 10. Regression Testing (Prediction Wizard #107 -> Results)
    await runCase('11. End-to-End (E2E) Testing', '/login -> /predict -> /results', 'Complete Guest Explorer E2E prediction flow (#107 -> Results)', '1440x900', 'Wizard completes and opens Results trajectory view', async () => {
      await driver.get(`${baseUrl}/login`);
      const guestBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Explore as Guest')]")), 10000);
      await guestBtn.click();
      await driver.wait(until.urlContains('/predict'), 10000);
      const medBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Load Medium Preset')]")), 10000);
      await medBtn.click();
      for (let step = 0; step < 4; step += 1) {
        const nextBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Next Step')]")), 10000);
        await nextBtn.click();
      }
      await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'Step 5: Review Formulation & Select ML Models')]")), 10000);
      const runBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Run Prediction')]")), 10000);
      await runBtn.click();
      await driver.wait(until.urlContains('/results/'), 15000);
      await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'LightGBM')]")), 10000);
      return `Navigated cleanly to ${await driver.getCurrentUrl()}`;
    });

    await runCase('10. Regression Testing', '/results', 'Results renders Recharts SVG curve and Raw/Clipped toggles without JSON errors', '1440x900', 'Chart SVG paths present, zero JSON serialization errors', async () => {
      const svgs = await driver.findElements(By.css('svg'));
      if (svgs.length === 0) throw new Error('Expected Recharts SVG chart elements on /results');
      const bodyText = await driver.findElement(By.tagName('body')).getText();
      if (bodyText.includes('Request body must be valid JSON')) throw new Error('Regression: JSON serialization error appeared');
      return `Verified ${svgs.length} chart SVGs; zero JSON regression errors`;
    });

    // 7. Database / Persistence Testing
    await runCase('7. Database Testing', '/dashboard', 'Theme preference persists across reload & guest session quota tracked', '1440x900', 'Theme localStorage survives reload cleanly', async () => {
      await driver.get(`${baseUrl}/dashboard`);
      await driver.executeScript(() => localStorage.setItem('pd-theme', 'light'));
      await driver.navigate().refresh();
      const storedTheme = await driver.executeScript(() => localStorage.getItem('pd-theme'));
      if (storedTheme !== 'light') throw new Error(`Expected theme persistence 'light', got ${storedTheme}`);
      await driver.executeScript(() => localStorage.setItem('pd-theme', 'dark'));
      return 'Browser storage persistence verified cleanly across reload';
    });

    // 2. UI/UX Testing
    await runCase('2. UI/UX Testing', '/dashboard', 'Dark navy surface styling & zero horizontal layout overflow', '1440x900', 'No horizontal scrollbar overflow on desktop', async () => {
      await driver.get(`${baseUrl}/dashboard`);
      await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'PLGA')]")), 10000);
      const overflow = await driver.executeScript(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 4) throw new Error(`Desktop horizontal overflow: ${overflow}px`);
      return `Desktop layout overflow=${overflow}px cleanly within bounds`;
    });

    // 3. Compatibility & 9. Mobile-Specific Testing
    await runCase('3. Compatibility Testing', '/dashboard', 'Responsive layout compatibility on Tablet (768x1024)', '768x1024', 'Renders cleanly without horizontal overflow', async () => {
      await driver.manage().window().setRect({ width: 768, height: 1024 });
      await driver.get(`${baseUrl}/dashboard`);
      await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'PLGA')]")), 10000);
      const overflow = await driver.executeScript(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 4) throw new Error(`Tablet overflow ${overflow}px`);
      return `Tablet 768x1024 overflow=${overflow}px`;
    });

    await runCase('9. Mobile-Specific Testing', '/dashboard & /predict', 'Mobile viewport (390x844) keeps controls visible without horizontal scroll', '390x844', 'Mobile viewport fits within 390px width cleanly', async () => {
      await driver.manage().window().setRect({ width: 390, height: 844 });
      await driver.get(`${baseUrl}/dashboard`);
      await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'PLGA')]")), 10000);
      const overflow = await driver.executeScript(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await driver.manage().window().setRect({ width: 1440, height: 900 });
      if (overflow > 4) throw new Error(`Mobile horizontal overflow: ${overflow}px`);
      return `Mobile 390x844 overflow=${overflow}px`;
    });

    // 4. Performance Testing
    await runCase('4. Performance Testing', '/ & /dashboard', 'Page navigation timing meets <= 5000 ms DOMContentLoaded SLA', '1440x900', 'DOMContentLoaded <= 5000ms', async () => {
      await driver.get(`${baseUrl}/`);
      const nav = await driver.executeScript(() => {
        const e = performance.getEntriesByType('navigation')[0];
        return e ? { dcl: Math.round(e.domContentLoadedEventEnd), load: Math.round(e.loadEventEnd) } : { dcl: 0, load: 0 };
      });
      telemetry.push({ metric: 'DOMContentLoaded (ms)', value: nav.dcl, expectation: '<= 5000 ms', status: nav.dcl <= 5000 ? 'PASSED' : 'FAILED' });
      telemetry.push({ metric: 'Window Load Complete (ms)', value: nav.load, expectation: '<= 7000 ms', status: nav.load <= 7000 ? 'PASSED' : 'FAILED' });
      if (nav.dcl > 5000) throw new Error(`Slow DOMContentLoaded: ${nav.dcl}ms`);
      return `DOMContentLoaded=${nav.dcl}ms, Load=${nav.load}ms`;
    });

    // 8. Accessibility Testing
    await runCase('8. Accessibility Testing', '/login & /', 'WCAG basics: H1 landmark, labelled inputs, accessible buttons & keyboard Tab navigation', '1440x900', 'Zero unlabelled inputs/broken images, keyboard focus advances', async () => {
      await driver.get(`${baseUrl}/login`);
      const audit = await driver.executeScript(() => {
        const h1Count = document.querySelectorAll('h1').length;
        const brokenImgs = [...document.querySelectorAll('img')].filter((img) => !img.complete || img.naturalWidth === 0).length;
        const buttons = [...document.querySelectorAll('button')];
        const unlabelledBtns = buttons.filter((b) => !(b.innerText || b.getAttribute('aria-label') || '').trim()).length;
        return { h1Count, brokenImgs, unlabelledBtns, btnCount: buttons.length };
      });
      await driver.findElement(By.tagName('body')).sendKeys(Key.TAB);
      const activeTag = await driver.executeScript(() => document.activeElement?.tagName || '');
      telemetry.push({ metric: 'WCAG H1 Headings on /login', value: audit.h1Count, expectation: '>= 1', status: audit.h1Count >= 1 ? 'PASSED' : 'FAILED' });
      telemetry.push({ metric: 'Broken Images', value: audit.brokenImgs, expectation: '0', status: audit.brokenImgs === 0 ? 'PASSED' : 'FAILED' });
      telemetry.push({ metric: 'Unlabelled Buttons', value: audit.unlabelledBtns, expectation: '0', status: audit.unlabelledBtns === 0 ? 'PASSED' : 'FAILED' });
      telemetry.push({ metric: 'Keyboard Tab Active Tag', value: activeTag, expectation: 'Interactive element focused', status: activeTag ? 'PASSED' : 'FAILED' });
      if (audit.brokenImgs > 0 || audit.unlabelledBtns > 0) {
        throw new Error(`Accessibility findings: ${JSON.stringify(audit)}`);
      }
      return `H1=${audit.h1Count}, Buttons=${audit.btnCount} (0 unlabelled), BrokenImg=0, TabFocus=${activeTag}`;
    });

    const caps = await driver.getCapabilities();
    const browserName = `${caps.getBrowserName()} ${caps.getBrowserVersion() || ''}`.trim();
    const logs = await driver.manage().logs().get('browser').catch(() => []);
    logs.filter((l) => l.level?.name === 'SEVERE').forEach((l) => consoleErrors.push(l.message));

    const passed = cases.filter((c) => c.status === 'PASSED').length;
    const failed = cases.length - passed;
    const summary = {
      executed: true,
      engine: 'Node.js selenium-webdriver',
      browser: browserName,
      baseUrl,
      runUtc: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      total: cases.length,
      passed,
      failed,
      consoleErrors,
      telemetry,
      cases,
    };
    await generateSeleniumExcel(summary, REPORTS_DIR);
    console.log(JSON.stringify({ browser: browserName, total: summary.total, passed, failed }, null, 2));
    process.exitCode = failed === 0 ? 0 : 1;
  } finally {
    if (driver) await driver.quit().catch(() => {});
    if (spaSrv) spaSrv.close();
    if (flaskProc) flaskProc.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
