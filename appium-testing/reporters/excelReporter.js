const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

class AppiumExcelReporter {
  constructor(outputPath = path.join(__dirname, '..', 'Appium_Android_Test_Report.xlsx')) {
    this.outputPath = outputPath;
    this.baseDir = path.dirname(outputPath);
    this.jsonPath = path.join(this.baseDir, 'Appium_Android_Test_Report.json');
    this.compatJsonPath = path.join(this.baseDir, 'appium-results.json');
    this.mdPath = path.join(this.baseDir, 'Appium_Android_Test_Report.md');
    this.junitPath = path.join(this.baseDir, 'appium-junit.xml');
    this.results = [];
    this.diagnostics = {
      runtimeStatus: '',
      deviceInfo: {},
      apkDetails: {},
      sessionInfo: {},
      backendInfo: {},
      logcatPath: '',
      appiumLogPath: '',
    };
  }

  setDiagnostics(diag) {
    this.diagnostics = { ...this.diagnostics, ...diag };
  }

  setRuntimeReason(reason) {
    this.diagnostics.runtimeStatus = reason;
  }

  addResult({
    id,
    suite,
    activity,
    name,
    status,
    startTimestamp = '',
    durationMs = 0,
    error = null,
    screenshotPath = '',
  }) {
    const rawStatus = String(status || 'NOT EXECUTED').toUpperCase();
    const normalizedStatus = ['PASSED', 'FAILED', 'NOT EXECUTED', 'BLOCKED'].includes(rawStatus)
      ? rawStatus
      : rawStatus === 'PASS'
      ? 'PASSED'
      : rawStatus === 'FAIL'
      ? 'FAILED'
      : 'NOT EXECUTED';

    const nowUtc = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
    this.results.push({
      id: id || `TC-APM-${String(this.results.length + 1).padStart(2, '0')}`,
      suite: suite || 'Android Mobile Suite',
      activity: activity || 'MainActivity',
      name,
      status: normalizedStatus,
      startTimestamp: startTimestamp || nowUtc,
      durationMs: Math.round(durationMs || 0),
      error: error ? (error.message || String(error)) : 'N/A',
      stack: error && error.stack ? String(error.stack) : 'N/A',
      screenshotPath: screenshotPath || 'N/A',
      timestamp: nowUtc,
    });
  }

  async generateReport() {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'PolyDrug AI Appium Automation Engine';
    workbook.created = new Date();

    const total = this.results.length;
    const passed = this.results.filter((r) => r.status === 'PASSED').length;
    const failed = this.results.filter((r) => r.status === 'FAILED').length;
    const blocked = this.results.filter((r) => r.status === 'BLOCKED').length;
    const notExecuted = this.results.filter((r) => r.status === 'NOT EXECUTED').length;
    const execCount = passed + failed;
    const passRate = execCount > 0 ? `${((passed / execCount) * 100).toFixed(1)}%` : 'N/A (NOT EXECUTED)';
    const totalDuration = this.results.reduce((acc, c) => acc + c.durationMs, 0);

    const sectionFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    const zebraFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    const passFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1E7DD' } };
    const failFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8D7DA' } };
    const blockedFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3CD' } };
    const greyFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    const thinBorder = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };

    const summarySheet = workbook.addWorksheet('Mobile Overview & KPIs', { views: [{ showGridLines: true }] });
    summarySheet.columns = [{ width: 4 }, { width: 30 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 18 }, { width: 22 }];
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
      { cell: 'E', title: 'Not Executed / Blocked', val: notExecuted + blocked, color: 'FF64748B' },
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

    const dev = this.diagnostics.deviceInfo || {};
    const apk = this.diagnostics.apkDetails || {};
    const sess = this.diagnostics.sessionInfo || {};
    const overallOutcome =
      execCount === 0
        ? blocked > 0
          ? `BLOCKED (${blocked} blocked)`
          : `NOT EXECUTED (${notExecuted} not executed)`
        : failed === 0 && blocked === 0 && notExecuted === 0
        ? 'PASSED'
        : `${passed} PASSED, ${failed} FAILED, ${blocked + notExecuted} UNEXECUTED`;

    const specs = [
      ['Target Android Package', 'com.polydrugai.app'],
      ['Main Launch Activity', 'com.polydrugai.app.MainActivity (Jetpack Compose)'],
      ['Automation Driver', 'Appium 2 + UiAutomator2 (Node.js webdriverio)'],
      ['Device / Emulator Details', dev.udid ? `${dev.udid} | ${dev.model} | Android ${dev.androidVersion} (API ${dev.apiLevel})` : 'None connected'],
      ['APK Build Details', apk.exists ? `v2.0.0 (code 2) | ${apk.sizeMb} MB (${apk.modifiedUtc})` : `Missing at ${apk.path || 'android/app/build/outputs/apk/debug/app-debug.apk'}`],
      ['Appium Session Diagnostics', sess.sessionId ? `Session ${sess.sessionId} @ ${sess.serverUrl}` : (this.diagnostics.runtimeStatus || 'No active Appium session')],
      ['Overall Outcome', overallOutcome],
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
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Start Timestamp', key: 'startTimestamp', width: 22 },
      { header: 'Duration (ms)', key: 'durationMs', width: 14 },
      { header: 'Device / Session', key: 'deviceSession', width: 32 },
      { header: 'Error / Stack Trace', key: 'error', width: 52 },
      { header: 'Screenshot Ref', key: 'screenshotPath', width: 32 },
    ];
    const dHeader = detailSheet.getRow(1);
    dHeader.eachCell((cell) => {
      cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = sectionFill;
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = thinBorder;
    });
    dHeader.height = 26;

    const devSessionLabel = dev.udid
      ? `${dev.udid} (${dev.model}) | ${sess.sessionId || 'no-session'}`
      : 'None';

    this.results.forEach((r, idx) => {
      const diagText =
        r.error === 'N/A'
          ? 'OK'
          : `${r.error}${r.stack && r.stack !== 'N/A' ? ` | ${r.stack.split('\n').slice(0, 2).join(' ')}` : ''}`;
      const row = detailSheet.addRow([
        r.id,
        r.suite,
        r.activity,
        r.name,
        r.status,
        r.startTimestamp,
        r.durationMs,
        devSessionLabel,
        diagText,
        r.screenshotPath || 'N/A',
      ]);
      const rowFill = idx % 2 === 0 ? zebraFill : { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1E293B' } };
        cell.fill = rowFill;
        cell.border = thinBorder;
        cell.alignment = { vertical: 'middle', wrapText: true };
        if (colNumber === 5) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          if (r.status === 'PASSED') {
            cell.fill = passFill;
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF16A34A' } };
          } else if (r.status === 'FAILED') {
            cell.fill = failFill;
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFDC2626' } };
          } else if (r.status === 'BLOCKED') {
            cell.fill = blockedFill;
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF92400E' } };
          } else {
            cell.fill = greyFill;
            cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF334155' } };
          }
        }
        if (colNumber === 7) cell.alignment = { horizontal: 'right', vertical: 'middle' };
      });
    });

    await workbook.xlsx.writeFile(this.outputPath);

    const payload = {
      platform: 'Appium',
      package: 'com.polydrugai.app',
      activity: 'com.polydrugai.app.MainActivity',
      executed: execCount > 0,
      overallOutcome,
      total,
      passed,
      failed,
      blocked,
      notExecuted,
      passRate,
      totalDurationMs: totalDuration,
      diagnostics: this.diagnostics,
      results: this.results,
    };
    const jsonString = JSON.stringify(payload, null, 2);
    fs.writeFileSync(this.jsonPath, jsonString, 'utf-8');
    fs.writeFileSync(this.compatJsonPath, jsonString, 'utf-8');

    const mdLines = [
      '# PolyDrug AI — Native Android Appium Test Report',
      '',
      `- **Generated:** ${new Date().toISOString()}`,
      `- **Package / Activity:** \`com.polydrugai.app\` / \`com.polydrugai.app.MainActivity\``,
      `- **Device / Emulator:** ${dev.udid ? `\`${dev.udid}\` (${dev.model}, Android ${dev.androidVersion} / API ${dev.apiLevel})` : 'None connected'}`,
      `- **APK:** ${apk.exists ? `\`${apk.sizeMb} MB\` (${apk.path})` : 'Missing'}`,
      `- **Appium Session:** ${sess.sessionId ? `\`${sess.sessionId}\` (${sess.serverUrl})` : this.diagnostics.runtimeStatus || 'Not active'}`,
      `- **Totals:** **${total}** total | **${passed}** PASSED | **${failed}** FAILED | **${blocked}** BLOCKED | **${notExecuted}** NOT EXECUTED (**Pass Rate:** ${passRate})`,
      '',
      '| Test ID | Suite | Status | Duration (ms) | Scenario | Notes |',
      '|---|---|---|---:|---|---|',
      ...this.results.map(
        (r) =>
          `| ${r.id} | ${r.suite} | **${r.status}** | ${r.durationMs} | ${r.name} | ${(r.error || 'OK').replace(/\|/g, '\\|')} |`,
      ),
      '',
    ];
    fs.writeFileSync(this.mdPath, mdLines.join('\n'), 'utf-8');

    const totalSec = (totalDuration / 1000).toFixed(3);
    const junitCases = this.results
      .map((r) => {
        const secs = (r.durationMs / 1000).toFixed(3);
        const head = `  <testcase classname="${escapeXml(r.suite)}" name="${escapeXml(`${r.id}: ${r.name}`)}" time="${secs}">`;
        if (r.status === 'FAILED') {
          return `${head}\n    <failure message="${escapeXml(r.error)}">${escapeXml(r.stack || r.error)}</failure>\n  </testcase>`;
        }
        if (r.status === 'BLOCKED' || r.status === 'NOT EXECUTED') {
          return `${head}\n    <skipped message="${escapeXml(`${r.status}: ${r.error}`)}" />\n  </testcase>`;
        }
        return `${head}\n  </testcase>`;
      })
      .join('\n');

    const junitXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      `<testsuite name="PolyDrugAI.Appium.Android" tests="${total}" failures="${failed}" errors="0" skipped="${blocked + notExecuted}" time="${totalSec}">`,
      junitCases,
      '</testsuite>',
      '',
    ].join('\n');
    fs.writeFileSync(this.junitPath, junitXml, 'utf-8');

    return { outputPath: this.outputPath, total, passed, failed, blocked, notExecuted };
  }
}

module.exports = AppiumExcelReporter;
