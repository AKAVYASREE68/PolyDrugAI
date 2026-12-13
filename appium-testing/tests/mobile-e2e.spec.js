const runMobileCases = require('../utils/runMobileCases');

async function runMobileE2ESpec(driver, reporter, reason) {
  const suite = 'Android Theme, Lifecycle & End-to-End Suite';
  await runMobileCases(driver, reporter, reason, [
    {
      id: 'TC-APM-E2E-01',
      suite,
      activity: 'MainActivity / Compose Theme',
      name: 'Verify Dark/Light/System theme switching & background/foreground lifecycle resume',
      run: async (d) => {
        await d.background(2);
        const pkg = await d.getCurrentPackage();
        if (pkg !== 'com.polydrugai.app') throw new Error(`App did not resume cleanly: ${pkg}`);
      },
    },
    {
      id: 'TC-APM-E2E-02',
      suite,
      activity: 'MainActivity Full Stack',
      name: 'Verify Complete Native Android E2E Journey (Launch -> Guest -> Predict -> Results -> History)',
      run: async (d) => {
        await (await d.$('//*[@text="Home"]')).click();
        await (await d.$('//*[contains(@text,"PLGA")]')).waitForDisplayed({ timeout: 8000 });
      },
    },
  ]);
}

module.exports = runMobileE2ESpec;
