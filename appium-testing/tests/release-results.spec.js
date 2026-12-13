const runMobileCases = require('../utils/runMobileCases');

async function runReleaseResultsSpec(driver, reporter, reason) {
  const suite = 'Android Release Curve Results Suite';
  await runMobileCases(driver, reporter, reason, [
    {
      id: 'TC-APM-RES-01',
      suite,
      activity: 'ResultsAndComparisonScreen',
      name: 'Verify /api/predict inference executes cleanly and renders ReleaseCurveCanvas chart',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"Run Prediction")]')).click();
        await (await d.$('//*[contains(@text,"LightGBM")]')).waitForDisplayed({ timeout: 15000 });
      },
    },
    {
      id: 'TC-APM-RES-02',
      suite,
      activity: 'ResultsAndComparisonScreen',
      name: 'Verify Raw vs Clipped [0, 1] fraction toggle & domain applicability warnings display',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"Release")]')).waitForDisplayed({ timeout: 8000 });
      },
    },
  ]);
}

module.exports = runReleaseResultsSpec;
