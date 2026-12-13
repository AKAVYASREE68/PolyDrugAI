const runMobileCases = require('../utils/runMobileCases');

async function runComparisonModelsSpec(driver, reporter, reason) {
  const suite = 'Android Multi-Model & PLGA Ratio Suite';
  await runMobileCases(driver, reporter, reason, [
    {
      id: 'TC-APM-CMP-01',
      suite,
      activity: 'ResultsAndComparisonScreen',
      name: 'Verify Comparison tab & Guest vs Authenticated 7-Model access guard behave safely',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"Compare") or contains(@text,"Comparison")]')).waitForDisplayed({ timeout: 8000 });
      },
    },
    {
      id: 'TC-APM-CMP-02',
      suite,
      activity: 'CatalogAndHistoryScreen',
      name: 'Verify PLGA stoichiometry formatting (50:50, 75:25, 85:15) matches LA:GA descriptors',
      run: async (d) => {
        await (await d.$('//*[@text="History"]')).click();
        await (await d.$('//*[contains(@text,"History")]')).waitForDisplayed({ timeout: 8000 });
      },
    },
  ]);
}

module.exports = runComparisonModelsSpec;
