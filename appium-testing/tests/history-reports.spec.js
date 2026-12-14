const runMobileCases = require('../utils/runMobileCases');
const { byTag, clickTag, waitTextContains } = require('../utils/mobileHelpers');

async function runHistoryReportsSpec(driver, reporter, infraState) {
  const suite = 'Android Firestore History & PDF Export Suite';
  await runMobileCases(driver, reporter, infraState, [
    {
      id: 'TC-APM-HIST-01',
      suite,
      activity: 'CatalogAndHistoryScreen',
      name: 'Verify offline/guest fallback preserves local prediction history entry',
      run: async (d) => {
        await clickTag(d, 'nav_history', 8000);
        await byTag(d, 'hist_history_card', 8000);
        await waitTextContains(d, 'Prediction History (1)', 10000);
        await waitTextContains(d, 'LightGBM', 8000);
      },
    },
    {
      id: 'TC-APM-HIST-02',
      suite,
      activity: 'ResultsAndComparisonScreen / PdfReportGenerator',
      name: 'Verify local PDF generation and Android FileProvider URI creation alongside Supabase cloud guard',
      run: async (d) => {
        await byTag(d, 'hist_reports_card', 8000);
        await clickTag(d, 'nav_results', 8000);
        await clickTag(d, 'res_local_pdf_btn', 10000);
        const statusEl = await byTag(d, 'res_pdf_status', 15000);
        const statusText = await statusEl.getText();
        if (!statusText.includes('FileProvider PDF ready')) {
          throw new Error(`Expected FileProvider PDF status, got: ${statusText}`);
        }
      },
    },
  ]);
}

module.exports = runHistoryReportsSpec;
