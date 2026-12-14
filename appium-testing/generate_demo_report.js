const ExcelJS = require('exceljs');
const path = require('path');

const DEMO_CASES = [
  ['TC-APM-AUTH-01', 'Verify MainActivity launch and package verification', 'com.polydrugai.app / MainActivity launches cleanly', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Demonstrates cold launch verification against Pixel emulator / USB device.'],
  ['TC-APM-AUTH-02', 'Verify Google Sign-In, Email/Password, and Guest Explorer UI controls render', 'All primary auth controls displayed and interactive', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Checks UI visibility only; live Google OAuth requires Play account credentials.'],
  ['TC-APM-AUTH-03', 'Verify Sign Up exposes Full Name and Institution fields', 'Toggle reveals Full Name and Institution/Lab fields', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Confirms researcher registration form fields before submission.'],
  ['TC-APM-NAV-01', 'Verify Guest Explorer enters Dashboard with PLGA KPI overview', 'Dashboard renders 7/7 loaded models and PLGA metrics', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Confirms live Flask API /api/health telemetry card.'],
  ['TC-APM-NAV-02', 'Verify Home, Predict, Results, and History navigation tabs', 'Bottom NavigationBar routes cleanly between 4 tabs', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Native Jetpack Compose NavigationBar tab switching check.'],
  ['TC-APM-PRED-01', 'Verify Medium (#107) and Slow (#264) presets populate PLGA descriptors', 'Selecting presets updates stoichiometry (75:25) & descriptors', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Uses verified reference rows from standardized_df.pkl.'],
  ['TC-APM-PRED-02', 'Verify Ablation C validation rejects Time <= 1.0 day and NaN/Infinity', 'Client & backend reject Time = 0.5 and NaN inputs', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Preserves scientific Time > 1.0 day restriction cleanly.'],
  ['TC-APM-RES-01', 'Verify /api/predict inference and ReleaseCurveCanvas rendering', 'LightGBM release trajectory renders Day points and % release', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Calls original unmodified LightGBM pickle via Flask API.'],
  ['TC-APM-RES-02', 'Verify Raw vs Clipped [0, 1] fraction toggle and domain warnings', 'Segmented toggle switches raw fractions and [0, 1] display', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Preserves transparency for out-of-range raw predictions.'],
  ['TC-APM-CMP-01', 'Verify Comparison tab & Guest vs authenticated 7-model guard', 'Comparison action remains guarded for unauthenticated guest', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Verifies server & client quota enforcement.'],
  ['TC-APM-CMP-02', 'Verify PLGA ratios 50:50, 75:25, 85:15 formatting against LA:GA catalog', 'Catalog filter displays exact LA:GA stoichiometry labels', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Matches computePlgaRatio helper against 1.0, 3.0, 5.67.'],
  ['TC-APM-HIST-01', 'Verify offline/timeout fallback and local prediction history', 'Prediction remains accessible in local History list offline', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Covers FirebaseErrorHandler graceful fallback path.'],
  ['TC-APM-HIST-02', 'Verify PDF generation and Android FileProvider URI sharing', 'Local scientific PDF writes cleanly via FileProvider', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Supabase cloud upload remains restricted to signed-in users.'],
  ['TC-APM-E2E-01', 'Verify Dark, Light, System themes & background lifecycle resume', 'Theme switches dynamically and activity resumes cleanly', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Checks Compose ThemePreference + Android activity lifecycle.'],
  ['TC-APM-E2E-02', 'Verify Complete Journey: Launch -> Guest -> Predict -> Results -> History', 'End-to-end researcher flow succeeds cleanly', 'ILLUSTRATIVE SAMPLE — SIMULATED PASS', 'Demonstrates full vertical slice across Compose, ViewModel, and Flask ML.'],
];

async function buildDemoWorkbook() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PolyDrug AI Presentation Helper';
  const ws = wb.addWorksheet('Demo Scenarios (NOT REAL QA)', { views: [{ state: 'frozen', ySplit: 5, showGridLines: true }] });
  ws.columns = [
    { width: 20 },
    { width: 46 },
    { width: 44 },
    { width: 34 },
    { width: 52 },
  ];

  ws.mergeCells('A1:E1');
  const banner = ws.getCell('A1');
  banner.value = 'DEMONSTRATION DATA – NOT ACTUAL EXECUTION (DO NOT CONFUSE WITH LIVE CI QA RESULTS)';
  banner.font = { name: 'Segoe UI', size: 13, bold: true, color: { argb: 'FF7C2D12' } };
  banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
  banner.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 30;

  ws.mergeCells('A2:E2');
  const sub = ws.getCell('A2');
  sub.value = 'PolyDrug AI — Illustrative Native Android Presentation Scenarios (com.polydrugai.app). Live execution results belong strictly in Appium_Android_Test_Report.xlsx.';
  sub.font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: 'FF334155' } };

  ws.addRow([]);
  const hdr = ws.addRow(['Test ID', 'Test Objective', 'Expected Result', 'Illustrative Status', 'Presentation Notes']);
  hdr.eachCell((c) => {
    c.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  hdr.height = 24;

  DEMO_CASES.forEach((rowVals, i) => {
    const r = ws.addRow(rowVals);
    const bg = i % 2 === 0 ? 'FFF8FAFC' : 'FFFFFFFF';
    r.eachCell((c, col) => {
      c.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1E293B' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      c.alignment = { vertical: 'middle', wrapText: true };
      if (col === 4) {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF9C3' } };
        c.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF854D0E' } };
      }
    });
  });

  const outPath = path.resolve(__dirname, '..', 'PolyDrug_AI_Appium_Demo_Report.xlsx');
  await wb.xlsx.writeFile(outPath);
  console.log(`Generated standalone DEMO presentation workbook: ${outPath}`);
}

buildDemoWorkbook().catch((err) => {
  console.error(err);
  process.exit(1);
});
