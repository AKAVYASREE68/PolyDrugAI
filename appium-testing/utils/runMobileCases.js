async function runMobileCases(driver, reporter, reason, specs) {
  for (const spec of specs) {
    const t0 = Date.now();
    if (!driver || typeof driver.$ !== 'function') {
      reporter.addResult({
        id: spec.id,
        suite: spec.suite,
        activity: spec.activity,
        name: spec.name,
        status: 'NOT EXECUTED',
        durationMs: 0,
        error: reason || 'Appium server / Android device not connected',
      });
      continue;
    }
    try {
      await spec.run(driver);
      reporter.addResult({
        id: spec.id,
        suite: spec.suite,
        activity: spec.activity,
        name: spec.name,
        status: 'PASS',
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      reporter.addResult({
        id: spec.id,
        suite: spec.suite,
        activity: spec.activity,
        name: spec.name,
        status: 'FAIL',
        durationMs: Date.now() - t0,
        error: err,
      });
    }
  }
}

module.exports = runMobileCases;
