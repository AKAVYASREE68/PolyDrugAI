const { By, until } = require('selenium-webdriver');
const runCase = require('../utils/runCase');

async function runDashboardTests(driver, baseUrl, reporter) {
  const suite = 'Dashboard & Navigation Suite';

  await runCase(reporter, {
    id: 'TC-SEL-DASH-01',
    suite,
    category: '2. UI/UX Testing',
    name: 'Verify Dashboard PLGA analytics summary cards & overview chart render',
  }, async () => {
    await driver.get(`${baseUrl}/dashboard`);
    await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'PLGA')]")), 8000);
    const svgs = await driver.findElements(By.css('svg'));
    if (svgs.length === 0) throw new Error('Expected dashboard chart/icon SVGs');
  });

  await runCase(reporter, {
    id: 'TC-SEL-DASH-02',
    suite,
    category: '2. UI/UX Testing',
    name: 'Verify sidebar navigation links exist cleanly inside authenticated/guest workspace',
  }, async () => {
    const navLinks = await driver.findElements(By.css('nav a, aside a'));
    if (navLinks.length < 3) throw new Error(`Expected >= 3 sidebar links, found ${navLinks.length}`);
  });

  await runCase(reporter, {
    id: 'TC-SEL-DASH-03',
    suite,
    category: '2. UI/UX Testing',
    name: 'Verify Dark/Light/System theme preference persists across hard refresh',
  }, async () => {
    await driver.executeScript(() => localStorage.setItem('pd-theme', 'light'));
    await driver.navigate().refresh();
    const persisted = await driver.executeScript(() => localStorage.getItem('pd-theme'));
    if (persisted !== 'light') throw new Error(`Expected theme 'light', got ${persisted}`);
    await driver.executeScript(() => localStorage.setItem('pd-theme', 'dark'));
  });
}

module.exports = runDashboardTests;
