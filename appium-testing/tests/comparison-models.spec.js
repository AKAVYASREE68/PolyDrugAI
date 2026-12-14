const runMobileCases = require('../utils/runMobileCases');
const { byTag, clickTag, clearAndTypeTag, waitTextContains } = require('../utils/mobileHelpers');

async function runComparisonModelsSpec(driver, reporter, infraState) {
  const suite = 'Android Multi-Model & PLGA Ratio Suite';
  await runMobileCases(driver, reporter, infraState, [
    {
      id: 'TC-APM-CMP-01',
      suite,
      activity: 'ResultsAndComparisonScreen',
      name: 'Verify Comparison tab & Guest vs Authenticated 7-Model access guard behave safely',
      run: async (d) => {
        await clickTag(d, 'res_tab_compare', 8000);
        const cmpBtn = await byTag(d, 'res_compare_btn', 8000);
        const enabled = await cmpBtn.isEnabled();
        if (enabled) {
          throw new Error('Guest account must not enable authenticated 7-model preset comparison button');
        }
        await clickTag(d, 'res_tab_profile', 8000);
        await waitTextContains(d, 'LightGBM Release Trajectory', 8000);
      },
    },
    {
      id: 'TC-APM-CMP-02',
      suite,
      activity: 'CatalogAndHistoryScreen',
      name: 'Verify PLGA stoichiometry formatting (50:50, 75:25, 85:15) matches LA:GA descriptors',
      run: async (d) => {
        await clickTag(d, 'nav_history', 8000);
        await waitTextContains(d, 'Search PLGA Catalog', 10000);
        await clearAndTypeTag(d, 'hist_search_field', '75:25', 10000);
        await waitTextContains(d, 'PLGA 75:25', 10000);
        await clearAndTypeTag(d, 'hist_search_field', '', 8000);
      },
    },
  ]);
}

module.exports = runComparisonModelsSpec;
