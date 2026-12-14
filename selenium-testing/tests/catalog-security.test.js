const { until } = require('selenium-webdriver');
const runCase = require('../utils/runCase');

async function runCatalogSecurityTests(driver, baseUrl, reporter) {
  const suite = 'Security & Route Isolation Suite';

  await runCase(reporter, {
    id: 'TC-SEL-SEC-01',
    suite,
    category: '5. Security Testing',
    name: 'Verify all 7 authenticated routes redirect unauthenticated users to /login',
  }, async () => {
    // Ensure guest/auth session cleared before route guard check
    await driver.executeScript(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    for (const r of ['/history', '/reports', '/compare', '/drugs', '/polymers', '/profile', '/admin']) {
      await driver.get(`${baseUrl}${r}`);
      await driver.wait(until.urlContains('/login'), 8000);
    }
  });

  await runCase(reporter, {
    id: 'TC-SEL-SEC-02',
    suite,
    category: '5. Security Testing',
    name: 'Verify zero Supabase Secret Keys or Firebase Admin private keys in browser DOM/WebStorage',
  }, async () => {
    await driver.get(`${baseUrl}/`);
    const leaks = await driver.executeScript(() => {
      const content = document.documentElement.innerHTML + JSON.stringify(localStorage) + JSON.stringify(sessionStorage);
      return ['SUPABASE_SECRET_KEY', 'sb_secret_', 'PRIVATE KEY', 'firebase-admin'].filter((k) => content.includes(k));
    });
    if (leaks.length > 0) throw new Error(`Sensitive marker found: ${leaks.join(', ')}`);
  });
}

module.exports = runCatalogSecurityTests;
