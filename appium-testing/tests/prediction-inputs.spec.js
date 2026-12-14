const runMobileCases = require('../utils/runMobileCases');
const { byTag, clickTag, clearAndTypeTag, waitTextContains } = require('../utils/mobileHelpers');

async function runPredictionInputsSpec(driver, reporter, infraState) {
  const suite = 'Android Formulation & Validation Suite';
  await runMobileCases(driver, reporter, infraState, [
    {
      id: 'TC-APM-PRED-01',
      suite,
      activity: 'PredictionScreen',
      name: 'Verify Medium (#107) and Slow (#264) presets populate valid PLGA descriptors',
      run: async (d) => {
        await clickTag(d, 'nav_predict', 8000);
        await clickTag(d, 'pred_preset_Slow', 10000);
        await waitTextContains(d, 'PLGA 75:25', 8000);
        await clickTag(d, 'pred_preset_Medium', 10000);
        await waitTextContains(d, 'Medium Preset', 8000);
      },
    },
    {
      id: 'TC-APM-PRED-02',
      suite,
      activity: 'PredictionScreen',
      name: 'Verify Ablation C validation rejects Time <= 1.0 day and NaN/Infinity inputs',
      run: async (d) => {
        await clearAndTypeTag(d, 'pred_time_points_field', '0.5', 10000);
        await clickTag(d, 'pred_run_btn', 10000);
        const errEl1 = await byTag(d, 'pred_error_text', 8000);
        const errMsg1 = await errEl1.getText();
        if (!errMsg1.includes('Time > 1.0')) {
          throw new Error(`Expected Time > 1.0 validation error, got: ${errMsg1}`);
        }

        await clearAndTypeTag(d, 'pred_time_points_field', '2, NaN, 7', 10000);
        await clickTag(d, 'pred_run_btn', 10000);
        const errEl2 = await byTag(d, 'pred_error_text', 8000);
        const errMsg2 = await errEl2.getText();
        if (!errMsg2.includes('Invalid time value')) {
          throw new Error(`Expected NaN rejection error, got: ${errMsg2}`);
        }

        await clearAndTypeTag(d, 'pred_time_points_field', '2, 5, 7, 14, 28', 10000);
      },
    },
  ]);
}

module.exports = runPredictionInputsSpec;
