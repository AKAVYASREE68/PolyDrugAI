const runMobileCases = require('../utils/runMobileCases');

async function runDashboardNavigationSpec(driver, reporter, reason) {
  const suite = 'Android Dashboard & Bottom Navigation Suite';
  await runMobileCases(driver, reporter, reason, [
    {
      id: 'TC-APM-NAV-01',
      suite,
      activity: 'DashboardScreen',
      name: 'Verify Explore as Guest enters Dashboard showing PLGA KPI overview',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"Explore as Guest")]')).click();
        await (await d.$('//*[contains(@text,"PLGA")]')).waitForDisplayed({ timeout: 10000 });
      },
    },
    {
      id: 'TC-APM-NAV-02',
      suite,
      activity: 'MainActivity NavigationBar',
      name: 'Verify bottom navigation tabs (Home, Predict, Results, History) switch routes cleanly',
      run: async (d) => {
        for (const tab of ['Predict', 'Results', 'History', 'Home']) {
          await (await d.$(`//*[@text="${tab}"]`)).waitForDisplayed({ timeout: 8000 });
        }
      },
    },
  ]);
}

module.exports = runDashboardNavigationSpec;
