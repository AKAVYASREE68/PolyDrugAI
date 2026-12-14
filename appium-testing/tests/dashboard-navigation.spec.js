const runMobileCases = require('../utils/runMobileCases');
const { byTag, clickTag, waitTextContains } = require('../utils/mobileHelpers');

async function runDashboardNavigationSpec(driver, reporter, infraState) {
  const suite = 'Android Dashboard & Bottom Navigation Suite';
  await runMobileCases(driver, reporter, infraState, [
    {
      id: 'TC-APM-NAV-01',
      suite,
      activity: 'DashboardScreen',
      name: 'Verify Explore as Guest enters Dashboard showing PLGA KPI overview and 7/7 loaded ML models',
      run: async (d) => {
        await clickTag(d, 'auth_guest_btn', 10000);
        await byTag(d, 'dash_header', 10000);
        await waitTextContains(d, 'PLGA', 10000);
        const kpi = await byTag(d, 'dash_models_kpi', 10000);
        await waitTextContains(d, '7/7', 12000);
        if (!kpi) throw new Error('Dashboard KPI card did not render');
      },
    },
    {
      id: 'TC-APM-NAV-02',
      suite,
      activity: 'MainActivity NavigationBar',
      name: 'Verify bottom navigation tabs (Home, Predict, Results, History) switch routes cleanly',
      run: async (d) => {
        await clickTag(d, 'nav_predict', 8000);
        await waitTextContains(d, 'Formulation Prediction Wizard', 8000);
        await clickTag(d, 'nav_results', 8000);
        await waitTextContains(d, 'Results & Curves', 8000);
        await clickTag(d, 'nav_history', 8000);
        await waitTextContains(d, 'History, Reports & Settings', 8000);
        await clickTag(d, 'nav_dashboard', 8000);
        await waitTextContains(d, 'PolyDrug AI Studio', 8000);
      },
    },
  ]);
}

module.exports = runDashboardNavigationSpec;
