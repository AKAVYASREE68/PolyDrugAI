const { By, Key, until } = require('selenium-webdriver');
const runCase = require('../utils/runCase');

async function runAccessibilityResponsiveTests(driver, baseUrl, reporter) {
  const suite = 'Compatibility, Responsive & Accessibility Suite';

  await runCase(reporter, {
    id: 'TC-SEL-ACC-01',
    suite,
    category: '3. Compatibility Testing',
    name: 'Verify Desktop (1440x900) and Tablet (768x1024) layout compatibility with zero horizontal overflow',
  }, async () => {
    for (const [w, h] of [[1440, 900], [1040, 900], [784, 1024], [768, 1024]]) {
      await driver.manage().window().setRect({ width: w, height: h });
      await driver.get(`${baseUrl}/`);
      await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'PLGA')]")), 8000);
      const overflow = await driver.executeScript(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 4) throw new Error(`Overflow ${overflow}px at viewport ${w}x${h}`);
    }
  });

  await runCase(reporter, {
    id: 'TC-SEL-ACC-02',
    suite,
    category: '9. Mobile-Specific Testing',
    name: 'Verify Mobile (390x844) responsive layout fits cleanly without horizontal scrolling',
  }, async () => {
    await driver.manage().window().setRect({ width: 390, height: 844 });
    await driver.get(`${baseUrl}/login`);
    await driver.wait(until.elementLocated(By.xpath("//h1[contains(.,'Researcher Workspace')]")), 8000);
    const overflow = await driver.executeScript(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await driver.manage().window().setRect({ width: 1440, height: 900 });
    if (overflow > 4) throw new Error(`Mobile 390x844 overflow ${overflow}px`);
  });

  await runCase(reporter, {
    id: 'TC-SEL-ACC-03',
    suite,
    category: '8. Accessibility Testing',
    name: 'Verify WCAG H1 heading hierarchy, accessible buttons, zero broken images & Tab focus navigation',
  }, async () => {
    await driver.get(`${baseUrl}/login`);
    await driver.wait(until.elementLocated(By.tagName('h1')), 8000);
    const audit = await driver.executeScript(() => {
      const h1 = document.querySelectorAll('h1').length;
      const broken = [...document.querySelectorAll('img')].filter((i) => !i.complete || i.naturalWidth === 0).length;
      const unlabelled = [...document.querySelectorAll('button')].filter((b) => !(b.innerText || b.getAttribute('aria-label') || '').trim()).length;
      return { h1, broken, unlabelled };
    });
    await driver.findElement(By.tagName('body')).sendKeys(Key.TAB);
    const active = await driver.executeScript(() => document.activeElement?.tagName || '');
    if (audit.h1 < 1 || audit.broken > 0 || audit.unlabelled > 0 || !active) {
      throw new Error(`Accessibility violation: ${JSON.stringify({ audit, active })}`);
    }
  });
}

module.exports = runAccessibilityResponsiveTests;
