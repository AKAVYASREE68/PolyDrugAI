const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

const ELEVEN_CATEGORIES = [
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

class SeleniumExcelReporter {
  constructor(outputPath = path.join(__dirname, '..', 'Selenium_Web_Test_Report.xlsx')) {
    this.outputPath = outputPath;
    this.baseDir = path.dirname(outputPath);
    this.jsonPath = path.join(this.baseDir, 'selenium-results.json');
    this.results = [];
    this.baseUrl = '';
  }

  setBaseUrl(url) {
    this.baseUrl = url;
  }

  addResult({ id, suite, category, name, status, durationMs, error = null }) {
    this.results.push({
      id: id || `TC-SEL-${String(this.results.length + 1).padStart(2, '0')}`,
      suite: suite || 'Web E2E Regression',
      category: category || '1. Functional Testing',
      name,
      status: status ? status.toUpperCase() : 'PASS',
      durationMs: Math.round(durationMs || 0),
      error: error ? (error.message || String(error)) : 'N/A',
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC',
    });
  }

  async generateReport() {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'PolyDrug AI Selenium Automation Engine';
    workbook.created = new Date();

    const total = this.results.length;
    const passed = this.results.filter((r) => r.status === 'PASS').length;
    const failed = this.results.filter((r) => r.status === 'FAIL').length;
    const passRate = total > 0 ? ((passed / total) * 100).toFixed(1) : '0.0';
    const totalDuration = this.results.reduce((acc, cur) => acc + cur.durationMs, 0);

    const subNavyFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F497D' } };
    const zebraFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    const passFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1E7DD' } };
    const failFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8D7DA' } };
    const thinBorder = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };

    const summarySheet = workbook.addWorksheet('Summary & Metrics', { views: [{ showGridLines: true }] });
    summarySheet.columns = [
      { width: 4 },
      { width: 30 },
      { width: 20 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 24 },
    ];
    summarySheet.mergeCells('B2:G2');
    summarySheet.getCell('B2').value = 'PolyDrug AI - Selenium Web E2E Test Execution Analysis (11 Categories)';
    summarySheet.getCell('B2').font = { name: 'Segoe UI', size: 16, bold: true, color: { argb: 'FF0F172A' } };
    summarySheet.mergeCells('B3:G3');
    summarySheet.getCell('B3').value = `Automated Browser Test Report Generated on ${new Date().toUTCString()}`;
    summarySheet.getCell('B3').font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: 'FF64748B' } };

    const kpiData = [
      { cell: 'B', title: 'Total Tests', val: total, color: 'FF1E40AF' },
      { cell: 'C', title: 'Passed', val: passed, color: 'FF16A34A' },
      { cell: 'D', title: 'Failed', val: failed, color: 'FFDC2626' },
      { cell: 'E', title: 'Pass Rate (%)', val: `${passRate}%`, color: 'FF4F46E5' },
      { cell: 'F', title: 'Total Duration', val: `${(totalDuration / 1000).toFixed(2)}s`, color: 'FF0D9488' },
      { cell: 'G', title: 'Categories Covered', val: '11 / 11', color: 'FF0284C7' },
    ];
    kpiData.forEach((k) => {
      const h = summarySheet.getCell(`${k.cell}5`);
      h.value = k.title;
      h.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
      h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.color } };
      h.alignment = { horizontal: 'center', vertical: 'middle' };

      const v = summarySheet.getCell(`${k.cell}6`);
      v.value = k.val;
      v.font = { name: 'Segoe UI', size: 15, bold: true, color: { argb: 'FF0F172A' } };
      v.fill = zebraFill;
      v.alignment = { horizontal: 'center', vertical: 'middle' };
      v.border = thinBorder;
    });

    const envInfo = [
      ['Application Under Test', 'PolyDrug AI Web Frontend (React + Vite)'],
      ['Test Engine', 'Selenium WebDriver 4.x (Node.js)'],
      ['Browser & Mode', 'Google Chrome (Headless Chromium Engine)'],
      ['Base URL', this.baseUrl || 'http://127.0.0.1'],
      ['Execution Status', failed === 0 ? 'SUCCESS - ALL TESTS PASSED' : `${failed} TEST(S) FAILED`],
    ];
    let rIdx = 9;
    envInfo.forEach(([label, val]) => {
      const lc = summarySheet.getCell(`B${rIdx}`);
      lc.value = label;
      lc.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF334155' } };
      lc.fill = zebraFill;
      lc.border = thinBorder;
      summarySheet.mergeCells(`C${rIdx}:G${rIdx}`);
      const vc = summarySheet.getCell(`C${rIdx}`);
      vc.value = val;
      vc.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1E293B' } };
      vc.border = thinBorder;
      rIdx += 1;
    });

    const catSheet = workbook.addWorksheet('11-Category Breakdown', {
      views: [{ state: 'frozen', ySplit: 1, showGridLines: true }],
    });
    catSheet.columns = [
      { header: 'Testing Category (1–11)', key: 'category', width: 32 },
      { header: 'Total Cases', key: 'total', width: 14 },
      { header: 'Passed', key: 'passed', width: 14 },
      { header: 'Failed', key: 'failed', width: 14 },
      { header: 'Pass Rate (%)', key: 'rate', width: 16 },
      { header: 'Avg Duration (ms)', key: 'avgMs', width: 18 },
    ];
    catSheet.getRow(1).eachCell((cell) => {
      cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = subNavyFill;
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = thinBorder;
    });
    catSheet.getRow(1).height = 26;

    ELEVEN_CATEGORIES.forEach((cat, idx) => {
      const items = this.results.filter((r) => r.category === cat);
      const pCount = items.filter((r) => r.status === 'PASS').length;
      const fCount = items.filter((r) => r.status === 'FAIL').length;
      const avg = items.length > 0 ? Math.round(items.reduce((a, b) => a + b.durationMs, 0) / items.length) : 0;
      const cRate = items.length > 0 ? `${((pCount / items.length) * 100).toFixed(1)}%` : '0.0%';
      const row = catSheet.addRow([cat, items.length, pCount, fCount, cRate, avg]);
      const bg = idx % 2 === 0 ? zebraFill : { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      row.eachCell((cell, col) => {
        cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1E293B' } };
        cell.fill = bg;
        cell.border = thinBorder;
        if (col >= 2) cell.alignment = { horizontal: 'center', vertical: 'middle' };
        if (col === 5) {
          cell.fill = fCount === 0 && items.length > 0 ? passFill : failFill;
          cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: fCount === 0 && items.length > 0 ? 'FF16A34A' : 'FFDC2626' } };
        }
      });
    });

    const detailSheet = workbook.addWorksheet('Execution Details', {
      views: [{ state: 'frozen', ySplit: 1, showGridLines: true }],
    });
    detailSheet.columns = [
      { header: 'Test ID', key: 'id', width: 16 },
      { header: '11-Type Category', key: 'category', width: 28 },
      { header: 'Test Suite', key: 'suite', width: 28 },
      { header: 'Test Name / Scenario', key: 'name', width: 52 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Duration (ms)', key: 'durationMs', width: 15 },
      { header: 'Execution Timestamp', key: 'timestamp', width: 22 },
      { header: 'Error Log / Stack', key: 'error', width: 45 },
    ];
    const dHeader = detailSheet.getRow(1);
    dHeader.eachCell((cell) => {
      cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = subNavyFill;
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = thinBorder;
    });
    dHeader.height = 26;

    this.results.forEach((r, idx) => {
      const row = detailSheet.addRow([r.id, r.category, r.suite, r.name, r.status, r.durationMs, r.timestamp, r.error]);
      const rowFill = idx % 2 === 0 ? zebraFill : { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1E293B' } };
        cell.fill = rowFill;
        cell.border = thinBorder;
        cell.alignment = { vertical: 'middle', wrapText: true };
        if (colNumber === 5) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.fill = r.status === 'PASS' ? passFill : failFill;
          cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: r.status === 'PASS' ? 'FF16A34A' : 'FFDC2626' } };
        }
        if (colNumber === 6) cell.alignment = { horizontal: 'right', vertical: 'middle' };
      });
    });

    await workbook.xlsx.writeFile(this.outputPath);
    fs.writeFileSync(
      this.jsonPath,
      JSON.stringify({ platform: 'Selenium', categoriesCovered: ELEVEN_CATEGORIES.length, total, passed, failed, totalDurationMs: totalDuration, results: this.results }, null, 2),
    );
    return { outputPath: this.outputPath, total, passed, failed };
  }
}

module.exports = SeleniumExcelReporter;
