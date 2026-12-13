const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

class AppiumExcelReporter {
  constructor(outputPath = path.join(__dirname, '..', 'Appium_Android_Test_Report.xlsx')) {
    this.outputPath = outputPath;
    this.jsonPath = path.join(path.dirname(outputPath), 'appium-results.json');
    this.results = [];
    this.runtimeReason = '';
  }

  setRuntimeReason(reason) {
    this.runtimeReason = reason;
  }

  addResult({ id, suite, activity, name, status, durationMs = 0, error = null }) {
    this.results.push({
      id: id || `TC-APM-${String(this.results.length + 1).padStart(2, '0')}`,
      suite: suite || 'Android Mobile Suite',
      activity: activity || 'MainActivity',
      name,
      status: status ? status.toUpperCase() : 'NOT EXECUTED',
      durationMs: Math.round(durationMs || 0),
      error: error ? (error.message || String(error)) : 'N/A',
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC',
    });
  }

  async generateReport() {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'PolyDrug AI Appium Automation Engine';
    workbook.created = new Date();

    const total = this.results.length;
    const passed = this.results.filter((r) => r.status === 'PASS').length;
    const failed = this.results.filter((r) => r.status === 'FAIL').length;
    const notExecuted = this.results.filter((r) => r.status === 'NOT EXECUTED').length;
    const execCount = passed + failed;
    const passRate = execCount > 0 ? ((passed / execCount) * 100).toFixed(1) : 'N/A (NOT EXECUTED)';
    const totalDuration = this.results.reduce((acc, c) => acc + c.durationMs, 0);

    const sectionFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    const zebraFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    const passFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1E7DD' } };
    const failFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8D7DA' } };
    const greyFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    const thinBorder = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };

    const summarySheet = workbook.addWorksheet('Mobile Overview & KPIs', { views: [{ showGridLines: true }] });
    summarySheet.columns = [{ width: 4 }, { width: 28 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 24 }, { width: 22 }];
    summarySheet.mergeCells('B2:G2');
    summarySheet.getCell('B2').value = 'PolyDrug AI - Native Android Appium Test Execution Analysis';
    summarySheet.getCell('B2').font = { name: 'Segoe UI', size: 16, bold: true, color: { argb: 'FF0F172A' } };
    summarySheet.mergeCells('B3:G3');
    summarySheet.getCell('B3').value = `Automated Mobile Test Report (UiAutomator2 Engine) - Generated ${new Date().toUTCString()}`;
    summarySheet.getCell('B3').font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: 'FF64748B' } };

    const kpiCards = [
      { cell: 'B', title: 'Total Mobile Tests', val: total, color: 'FF1E40AF' },
      { cell: 'C', title: 'Passed', val: passed, color: 'FF16A34A' },
      { cell: 'D', title: 'Failed', val: failed, color: 'FFDC2626' },
      { cell: 'E', title: 'Not Executed', val: notExecuted, color: 'FF64748B' },
      { cell: 'F', title: 'Pass Rate', val: passRate, color: 'FF4F46E5' },
      { cell: 'G', title: 'Total Duration', val: `${(totalDuration / 1000).toFixed(2)}s`, color: 'FF0D9488' },
    ];
    kpiCards.forEach((k) => {
      const h = summarySheet.getCell(`${k.cell}5`);
      h.value = k.title;
      h.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
      h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k.color } };
      h.alignment = { horizontal: 'center', vertical: 'middle' };

      const v = summarySheet.getCell(`${k.cell}6`);
      v.value = k.val;
      v.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FF0F172A' } };
      v.fill = zebraFill;
      v.alignment = { horizontal: 'center', vertical: 'middle' };
      v.border = thinBorder;
    });

    const specs = [
      ['Target Android Package', 'com.polydrugai.app'],
      ['Main Launch Activity', 'com.polydrugai.app.MainActivity (Jetpack Compose)'],
      ['Automation Driver', 'Appium UiAutomator2 (Node.js webdriverio)'],
      ['Target Android API Levels', 'API 24 to 34 (Android 7.0 - 14)'],
      ['Runtime / Hardware Status', this.runtimeReason || 'Executed against live Android UiAutomator2 session'],
      ['Overall Outcome', execCount === 0 ? 'NOT EXECUTED (No device/Appium attached)' : (failed === 0 ? 'PASSED' : `${failed} FAILED`)],
    ];
    let rIdx = 9;
    specs.forEach(([label, val]) => {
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

    const detailSheet = workbook.addWorksheet('Execution Details', { views: [{ state: 'frozen', ySplit: 1, showGridLines: true }] });
    detailSheet.columns = [
      { header: 'Test ID', key: 'id', width: 18 },
      { header: 'Mobile Suite', key: 'suite', width: 28 },
      { header: 'Target Activity', key: 'activity', width: 24 },
      { header: 'Scenario / Assertion', key: 'name', width: 48 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Duration (ms)', key: 'durationMs', width: 14 },
      { header: 'Execution Timestamp', key: 'timestamp', width: 22 },
      { header: 'Log / Diagnostics', key: 'error', width: 52 },
    ];
    const dHeader = detailSheet.getRow(1);
    dHeader.eachCell((cell) => {
      cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = sectionFill;
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = thinBorder;
    });
    dHeader.height = 26;

    this.results.forEach((r, idx) => {
      const row = detailSheet.addRow([r.id, r.suite, r.activity, r.name, r.status, r.durationMs, r.timestamp, r.error]);
      const rowFill = idx % 2 === 0 ? zebraFill : { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1E293B' } };
        cell.fill = rowFill;
        cell.border = thinBorder;
        cell.alignment = { vertical: 'middle', wrapText: true };
        if (colNumber === 5) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (r.status === 'PASS') {
            cell.fill = passFill;
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF16A34A' } };
          } else if (r.status === 'FAIL') {
            cell.fill = failFill;
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFDC2626' } };
          } else {
            cell.fill = greyFill;
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF334155' } };
          }
        }
        if (colNumber === 6) cell.alignment = { horizontal: 'right', vertical: 'middle' };
      });
    });

    await workbook.xlsx.writeFile(this.outputPath);
    fs.writeFileSync(
      this.jsonPath,
      JSON.stringify({ platform: 'Appium', executed: execCount > 0, reason: this.runtimeReason, total, passed, failed, notExecuted, results: this.results }, null, 2),
    );
    return { outputPath: this.outputPath, total, passed, failed, notExecuted };
  }
}

module.exports = AppiumExcelReporter;
