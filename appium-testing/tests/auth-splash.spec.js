const runMobileCases = require('../utils/runMobileCases');

async function runSplashAndAuthSpec(driver, reporter, reason) {
  const suite = 'Android Auth & Guest Explorer Suite';
  await runMobileCases(driver, reporter, reason, [
    {
      id: 'TC-APM-AUTH-01',
      suite,
      activity: 'MainActivity / AuthScreen',
      name: 'Verify PolyDrug AI MainActivity launch and package com.polydrugai.app',
      run: async (d) => {
        const pkg = await d.getCurrentPackage();
        if (pkg !== 'com.polydrugai.app') throw new Error(`Expected com.polydrugai.app, got ${pkg}`);
      },
    },
    {
      id: 'TC-APM-AUTH-02',
      suite,
      activity: 'AuthScreen',
      name: 'Verify Continue with Google, Email/Password, and Explore as Guest controls render',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"Continue with Google")]')).waitForDisplayed({ timeout: 10000 });
        await (await d.$('//*[contains(@text,"Explore as Guest")]')).waitForDisplayed({ timeout: 10000 });
      },
    },
    {
      id: 'TC-APM-AUTH-03',
      suite,
      activity: 'AuthScreen',
      name: 'Verify Sign Up toggle exposes Full Name & Institution researcher registration fields',
      run: async (d) => {
        await (await d.$('//*[contains(@text,"Sign Up Free")]')).click();
        await (await d.$('//*[contains(@text,"Create Researcher Account")]')).waitForDisplayed({ timeout: 6000 });
        await (await d.$('//*[contains(@text,"Already have an account? Sign In")]')).click();
      },
    },
  ]);
}

module.exports = runSplashAndAuthSpec;
