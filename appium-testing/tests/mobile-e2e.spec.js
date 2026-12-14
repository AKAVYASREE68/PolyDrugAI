const runMobileCases = require('../utils/runMobileCases');
const { byTag, clickTag, waitTextContains } = require('../utils/mobileHelpers');

async function runMobileE2ESpec(driver, reporter, infraState) {
  const suite = 'Android Theme, Lifecycle & End-to-End Suite';
  await runMobileCases(driver, reporter, infraState, [
    {
      id: 'TC-APM-E2E-01',
      suite,
      activity: 'MainActivity / Compose Theme',
      name: 'Verify Dark/Light/System theme switching & background/foreground lifecycle resume',
      run: async (d) => {
        await clickTag(d, 'nav_history', 8000);
        await clickTag(d, 'theme_LIGHT', 8000);
        await clickTag(d, 'theme_SYSTEM', 8000);
        await clickTag(d, 'theme_DARK', 8000);
        await d.background(2);
        const pkg = await d.getCurrentPackage();
        if (pkg !== 'com.polydrugai.app') throw new Error(`App did not resume cleanly: ${pkg}`);
      },
    },
    {
      id: 'TC-APM-E2E-02',
      suite,
      activity: 'MainActivity Full Stack',
      name: 'Verify Complete Native Android E2E Journey (Home -> Wizard -> Slow Preset -> Predict -> Results -> History)',
      run: async (d) => {
        await clickTag(d, 'nav_dashboard', 8000);
        await waitTextContains(d, 'PolyDrug AI Studio', 10000);
        await clickTag(d, 'dash_launch_wizard_btn', 8000);
        await clickTag(d, 'pred_preset_Slow', 10000);
        await clickTag(d, 'pred_run_btn', 10000);
        await waitTextContains(d, 'LightGBM Release Trajectory', 20000);
        await byTag(d, 'res_chart_card', 8000);
        await clickTag(d, 'nav_history', 8000);
        await waitTextContains(d, 'Prediction History (2)', 10000);
      },
    },
  ]);
}

module.exports = runMobileE2ESpec;
