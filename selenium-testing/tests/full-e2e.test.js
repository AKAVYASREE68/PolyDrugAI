const { By, until } = require('selenium-webdriver');
const runCase = require('../utils/runCase');

async function runFullE2ETests(driver, baseUrl, reporter) {
  const suite = 'End-to-End Researcher Journey Suite';

  await runCase(reporter, {
    id: 'TC-SEL-E2E-01',
    suite,
    category: '4. Performance Testing',
    name: 'Verify Navigation Timing performance SLA (DOMContentLoaded <= 5000ms)',
  }, async () => {
    await driver.get(`${baseUrl}/`);
    const nav = await driver.executeScript(() => {
      const e = performance.getEntriesByType('navigation')[0];
      return e ? Math.round(e.domContentLoadedEventEnd) : 0;
    });
    if (nav > 5000) throw new Error(`Slow DOMContentLoaded: ${nav}ms`);
  });

  await runCase(reporter, {
    id: 'TC-SEL-E2E-02',
    suite,
    category: '11. End-to-End (E2E) Testing',
    name: 'Verify complete Researcher Guest flow: Landing -> Login -> Guest -> Slow #264 Predict -> Results -> Dashboard',
  }, async () => {
    await driver.get(`${baseUrl}/login`);
    const guestBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Explore as Guest')]")), 8000);
    await guestBtn.click();
    await driver.wait(until.urlContains('/predict'), 8000);
    const slowBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Load Slow Preset')]")), 8000);
    await slowBtn.click();
    for (let i = 0; i < 4; i += 1) {
      await (await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Next Step')]")), 8000)).click();
    }
    await (await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Run Prediction')]")), 8000)).click();
    await driver.wait(until.urlContains('/results/'), 15000);
    await driver.get(`${baseUrl}/dashboard`);
    await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'PLGA')]")), 8000);
  });
}

module.exports = runFullE2ETests;
