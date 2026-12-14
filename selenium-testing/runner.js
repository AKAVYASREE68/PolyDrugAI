const path = require('path');
const LocalWebServer = require('./utils/localServer');
const DriverFactory = require('./utils/driverFactory');
const SeleniumExcelReporter = require('./reporters/excelReporter');

const runAuthTests = require('./tests/auth.test');
const runDashboardTests = require('./tests/dashboard.test');
const runPredictionWizardTests = require('./tests/prediction-wizard.test');
const runResultsVisualizationTests = require('./tests/results-visualization.test');
const runCatalogSecurityTests = require('./tests/catalog-security.test');
const runAccessibilityResponsiveTests = require('./tests/accessibility-responsive.test');
const runDatabaseAndRegressionTests = require('./tests/database-regression.test');
const runFullE2ETests = require('./tests/full-e2e.test');

async function main() {
  console.log('===========================================================');
  console.log('   PolyDrug AI Selenium Web E2E Automation Runner (11 Types)');
  console.log('===========================================================');

  const headless = !process.argv.includes('--headed');
  const server = new LocalWebServer();
  const reporter = new SeleniumExcelReporter(path.join(__dirname, 'Selenium_Web_Test_Report.xlsx'));
  let driver = null;

  try {
    const { baseUrl, apiUrl } = await server.start();
    reporter.setBaseUrl(baseUrl);
    console.log(`[Runner] Local web=${baseUrl}, api=${apiUrl} (Headless=${headless})`);
    driver = await DriverFactory.createDriver(headless);

    await runAuthTests(driver, baseUrl, reporter);
    await runDashboardTests(driver, baseUrl, reporter);
    await runPredictionWizardTests(driver, baseUrl, reporter);
    await runResultsVisualizationTests(driver, apiUrl, reporter);
    await runCatalogSecurityTests(driver, baseUrl, reporter);
    await runAccessibilityResponsiveTests(driver, baseUrl, reporter);
    await runDatabaseAndRegressionTests(driver, baseUrl, apiUrl, reporter);
    await runFullE2ETests(driver, baseUrl, reporter);
  } finally {
    if (driver) await driver.quit().catch(() => {});
    server.stop();
  }

  const summary = await reporter.generateReport();
  console.log('Selenium Report Summary:', JSON.stringify(summary));
  if (summary.failed > 0 || summary.total === 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[Runner] Fatal Error:', err);
  process.exit(1);
});
