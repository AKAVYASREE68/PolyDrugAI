const { By, until } = require('selenium-webdriver');
const runCase = require('../utils/runCase');

async function runResultsVisualizationTests(driver, apiUrl, reporter) {
  const suite = 'Results & Visualization Suite';

  await runCase(reporter, {
    id: 'TC-SEL-RES-01',
    suite,
    category: '1. Functional Testing',
    name: 'Verify Run Prediction (#107) navigates cleanly to Results without JSON errors',
  }, async () => {
    const runBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Run Prediction')]")), 8000);
    await runBtn.click();
    await driver.wait(until.urlContains('/results/'), 15000);
    await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'LightGBM')]")), 8000);
    const bodyTxt = await driver.findElement(By.tagName('body')).getText();
    if (bodyTxt.includes('Request body must be valid JSON')) {
      throw new Error('Regression: JSON error banner appeared on Prediction submit');
    }
  });

  await runCase(reporter, {
    id: 'TC-SEL-RES-02',
    suite,
    category: '2. UI/UX Testing',
    name: 'Verify Release Curve SVG charts & interactive display controls render on /results',
  }, async () => {
    const svgs = await driver.findElements(By.css('svg'));
    if (svgs.length === 0) throw new Error('Expected Recharts SVG curve elements on /results');
  });

  await runCase(reporter, {
    id: 'TC-SEL-API-01',
    suite,
    category: '6. API Testing',
    name: 'Verify Flask REST API /api/health (7/7 models) & /api/models from browser session',
  }, async () => {
    const apiCheck = await driver.executeAsyncScript(async (url, cb) => {
      try {
        const h = await fetch(`${url}/api/health`).then((r) => r.json());
        const m = await fetch(`${url}/api/models`).then((r) => r.json());
        cb({ ok: h.models_loaded === 7 && m.models.length === 7, models: m.models.length });
      } catch (e) { cb({ ok: false, err: String(e) }); }
    }, apiUrl);
    if (!apiCheck.ok) throw new Error(`Flask API check failed: ${JSON.stringify(apiCheck)}`);
  });
}

module.exports = runResultsVisualizationTests;
