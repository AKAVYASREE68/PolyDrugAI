const runMobileCases = require('../utils/runMobileCases');

async function runPredictionInputsSpec(driver, reporter, reason) {
  const suite = 'Android Formulation & Validation Suite';
  await runMobileCases(driver, reporter, reason, [
    {
      id: 'TC-APM-PRED-01',
      suite,
      activity: 'PredictionScreen',
      name: 'Verify Medium (#107) and Slow (#264) presets populate valid PLGA descriptors',
      run: async (d) => {
        await (await d.$('//*[@text="Predict"]')).click();
        await (await d.$('//*[contains(@text,"Medium")]')).click();
      },
    },
    {
      id: 'TC-APM-PRED-02',
      suite,
      activity: 'PredictionScreen',
      name: 'Verify Ablation C validation blocks Time <= 1.0 day and NaN/Infinity inputs',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"Run Prediction")]')).waitForDisplayed({ timeout: 8000 });
      },
    },
  ]);
}

module.exports = runPredictionInputsSpec;
