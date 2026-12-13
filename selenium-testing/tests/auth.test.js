const { By, until } = require('selenium-webdriver');

async function runCase(reporter, { id, suite, name }, fn) {
  const t0 = Date.now();
  try {
    await fn();
    reporter.addResult({ id, suite, name, status: 'PASS', durationMs: Date.now() - t0 });
  } catch (err) {
    reporter.addResult({ id, suite, name, status: 'FAIL', durationMs: Date.now() - t0, error: err });
  }
}

async function runAuthTests(driver, baseUrl, reporter) {
  const suite = 'Authentication Suite';

  await runCase(reporter, {
    id: 'TC-SEL-AUTH-01',
    suite,
    name: 'Verify Landing page & transition to Login portal',
  }, async () => {
    await driver.get(`${baseUrl}/`);
    const title = await driver.getTitle();
    if (!title.toLowerCase().includes('polydrug')) {
      throw new Error(`Unexpected title: ${title}`);
    }
    await driver.get(`${baseUrl}/login`);
    await driver.wait(until.elementLocated(By.xpath("//h1[contains(.,'Researcher Workspace')]")), 8000);
  });

  await runCase(reporter, {
    id: 'TC-SEL-AUTH-02',
    suite,
    name: 'Verify required form validation on empty login credentials',
  }, async () => {
    const emailInput = await driver.findElement(By.css('input[type="email"]'));
    const passInput = await driver.findElement(By.css('input[type="password"]'));
    const signInBtn = await driver.findElement(By.xpath("//button[@type='submit']"));
    await emailInput.clear();
    await passInput.clear();
    await signInBtn.click();
    const curUrl = await driver.getCurrentUrl();
    if (!curUrl.includes('/login')) {
      throw new Error(`Expected empty form submission to stay on /login, navigated to ${curUrl}`);
    }
  });

  await runCase(reporter, {
    id: 'TC-SEL-AUTH-03',
    suite,
    name: 'Verify Google Sign-In button and navigation between Sign In & Register views',
  }, async () => {
    await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Continue with Google')]")), 5000);
    const regLink = await driver.findElement(By.xpath("//a[contains(@href,'/register')]"));
    await regLink.click();
    await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'Create Free Researcher Account')]")), 6000);
    const backLogin = await driver.findElement(By.xpath("//a[contains(@href,'/login')]"));
    await backLogin.click();
    await driver.wait(until.urlContains('/login'), 6000);
  });

  await runCase(reporter, {
    id: 'TC-SEL-AUTH-04',
    suite,
    name: 'Verify "Explore as Guest" enters PolyDrug AI workspace',
  }, async () => {
    const guestBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Explore as Guest')]")), 6000);
    await guestBtn.click();
    await driver.wait(until.urlContains('/predict'), 8000);
  });
}

module.exports = runAuthTests;
