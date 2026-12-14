const path = require('path');
const { saveFailureScreenshot } = require('./mobileHelpers');

function withTimeout(promise, ms, testId) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${testId} exceeded ${ms}ms execution timeout`)), ms),
    ),
  ]);
}

async function runMobileCases(driver, reporter, infraState, specs) {
  const screenshotDir = path.join(__dirname, '..', 'screenshots');
  const perTestTimeoutMs = parseInt(process.env.APPIUM_SPEC_TIMEOUT_MS || '35000', 10);

  for (const spec of specs) {
    const t0 = Date.now();
    const startTimestamp = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';

    if (!driver || typeof driver.$ !== 'function') {
      const status = infraState && infraState.blocked ? 'BLOCKED' : 'NOT EXECUTED';
      reporter.addResult({
        id: spec.id,
        suite: spec.suite,
        activity: spec.activity,
        name: spec.name,
        status,
        startTimestamp,
        durationMs: 0,
        error: (infraState && infraState.reason) || 'Appium server / Android device not connected',
      });
      continue;
    }

    try {
      await withTimeout(spec.run(driver), perTestTimeoutMs, spec.id);
      const elapsed = Date.now() - t0;
      console.log(`[Spec] ${spec.id} -> PASSED (${elapsed}ms)`);
      reporter.addResult({
        id: spec.id,
        suite: spec.suite,
        activity: spec.activity,
        name: spec.name,
        status: 'PASSED',
        startTimestamp,
        durationMs: elapsed,
      });
    } catch (err) {
      const screenshotPath = await saveFailureScreenshot(driver, screenshotDir, spec.id);
      const elapsed = Date.now() - t0;
      console.error(`[Spec] ${spec.id} -> FAILED (${elapsed}ms): ${err.message}`);
      reporter.addResult({
        id: spec.id,
        suite: spec.suite,
        activity: spec.activity,
        name: spec.name,
        status: 'FAILED',
        startTimestamp,
        durationMs: elapsed,
        error: err,
        screenshotPath,
      });
    }
  }
}

module.exports = runMobileCases;
