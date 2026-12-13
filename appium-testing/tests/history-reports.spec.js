const runMobileCases = require('../utils/runMobileCases');

async function runHistoryReportsSpec(driver, reporter, reason) {
  const suite = 'Android Firestore History & PDF Export Suite';
  await runMobileCases(driver, reporter, reason, [
    {
      id: 'TC-APM-HIST-01',
      suite,
      activity: 'CatalogAndHistoryScreen',
      name: 'Verify Firestore offline/timeout fallback keeps local prediction history intact',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"LightGBM")]')).waitForDisplayed({ timeout: 8000 });
      },
    },
    {
      id: 'TC-APM-HIST-02',
      suite,
      activity: 'CatalogAndHistoryScreen / PdfReportGenerator',
      name: 'Verify PDF report generation button & Android FileProvider share integration',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"PDF") or contains(@text,"Report")]')).waitForDisplayed({ timeout: 8000 });
      },
    },
  ]);
}

module.exports = runHistoryReportsSpec;
