async function runCase(reporter, { id, suite, name }, fn) {
  const t0 = Date.now();
  try {
    await fn();
    reporter.addResult({ id, suite, name, status: 'PASS', durationMs: Date.now() - t0 });
  } catch (err) {
    reporter.addResult({ id, suite, name, status: 'FAIL', durationMs: Date.now() - t0, error: err });
  }
}

module.exports = runCase;
