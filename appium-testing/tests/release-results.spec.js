const runMobileCases = require('../utils/runMobileCases');
const { byTag, clickTag, waitTextContains } = require('../utils/mobileHelpers');

async function runReleaseResultsSpec(driver, reporter, infraState) {
  const suite = 'Android Release Curve Results Suite';
  await runMobileCases(driver, reporter, infraState, [
    {
      id: 'TC-APM-RES-01',
      suite,
      activity: 'ResultsAndComparisonScreen',
      name: 'Verify /api/predict inference executes cleanly and renders ReleaseCurveCanvas chart',
      run: async (d) => {
        await clickTag(d, 'pred_run_btn', 10000);
        await waitTextContains(d, 'LightGBM Release Trajectory', 20000);
        await byTag(d, 'res_chart_card', 10000);
        await waitTextContains(d, 'Day 2.00', 10000);
        await waitTextContains(d, '%', 8000);
      },
    },
    {
      id: 'TC-APM-RES-02',
      suite,
      activity: 'ResultsAndComparisonScreen',
      name: 'Verify Raw vs Clipped [0, 1] fraction toggle & domain applicability warnings display',
      run: async (d) => {
        await clickTag(d, 'res_toggle_raw', 8000);
        await waitTextContains(d, 'Raw ', 8000);
        await clickTag(d, 'res_toggle_clipped', 8000);
        await waitTextContains(d, 'Clipped [0-1]', 8000);
      },
    },
  ]);
}

module.exports = runReleaseResultsSpec;
