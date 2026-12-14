const runMobileCases = require('../utils/runMobileCases');
const { byTag, clickTag, waitTextContains } = require('../utils/mobileHelpers');

async function runSplashAndAuthSpec(driver, reporter, infraState) {
  const suite = 'Android Auth & Guest Explorer Suite';
  await runMobileCases(driver, reporter, infraState, [
    {
      id: 'TC-APM-AUTH-01',
      suite,
      activity: 'MainActivity / AuthScreen',
      name: 'Verify PolyDrug AI MainActivity launch and package com.polydrugai.app',
      run: async (d) => {
        const pkg = await d.getCurrentPackage();
        if (pkg !== 'com.polydrugai.app') throw new Error(`Expected com.polydrugai.app, got ${pkg}`);
        const act = await d.getCurrentActivity();
        if (!String(act).includes('MainActivity')) throw new Error(`Expected MainActivity, got ${act}`);
      },
    },
    {
      id: 'TC-APM-AUTH-02',
      suite,
      activity: 'AuthScreen',
      name: 'Verify Google Sign-In, Email/Password, and Guest Explorer UI controls render',
      run: async (d) => {
        await byTag(d, 'auth_google_btn', 10000);
        await byTag(d, 'auth_email_field', 8000);
        await byTag(d, 'auth_password_field', 8000);
        await byTag(d, 'auth_submit_btn', 8000);
        await byTag(d, 'auth_guest_btn', 10000);
      },
    },
    {
      id: 'TC-APM-AUTH-03',
      suite,
      activity: 'AuthScreen',
      name: 'Verify Sign Up toggle exposes Full Name & Institution researcher registration fields',
      run: async (d) => {
        await clickTag(d, 'auth_toggle_mode_btn', 8000);
        await waitTextContains(d, 'Create Researcher Account', 8000);
        await byTag(d, 'auth_name_field', 8000);
        await byTag(d, 'auth_institution_field', 8000);
        await clickTag(d, 'auth_toggle_mode_btn', 8000);
        await waitTextContains(d, 'Researcher Sign In', 8000);
      },
    },
  ]);
}

module.exports = runSplashAndAuthSpec;
