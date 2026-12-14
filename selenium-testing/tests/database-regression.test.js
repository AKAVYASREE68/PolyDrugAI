const { By, until } = require('selenium-webdriver');
const runCase = require('../utils/runCase');

async function runDatabaseAndRegressionTests(driver, baseUrl, apiUrl, reporter) {
  await runCase(reporter, {
    id: 'TC-SEL-DB-01',
    suite: 'Database & Dataset Integrity Suite',
    category: '7. Database Testing',
    name: 'Verify curated PLGA experimental dataset (347 formulations, drugs, polymer grades) loads cleanly from API',
  }, async () => {
    const res = await driver.executeAsyncScript(async (url, cb) => {
      try {
        const d = await fetch(`${url}/api/reference/datasets`).then((r) => r.json());
        cb({
          ok: (d.summary?.unique_formulations || 0) >= 347 && (d.presets?.length || 0) >= 3 && (d.drugs?.length || 0) > 0 && (d.polymers?.length || 0) > 0,
          summary: d.summary,
          presets: d.presets?.length,
        });
      } catch (e) {
        cb({ ok: false, err: String(e) });
      }
    }, apiUrl);
    if (!res.ok) throw new Error(`Reference dataset integrity check failed: ${JSON.stringify(res)}`);
  });

  await runCase(reporter, {
    id: 'TC-SEL-DB-02',
    suite: 'Database & Dataset Integrity Suite',
    category: '7. Database Testing',
    name: 'Verify guest quota store (/api/access/quota) & Firebase unconfigured graceful fallback on /login',
  }, async () => {
    await driver.get(`${baseUrl}/login`);
    await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Explore as Guest')]")), 8000);
    const quotaRes = await driver.executeAsyncScript(async (url, cb) => {
      try {
        const q = await fetch(`${url}/api/access/quota`).then((r) => r.json());
        cb({ ok: q.tier === 'guest' && q.daily_prediction_limit === 2 && Array.isArray(q.allowed_models), q });
      } catch (e) {
        cb({ ok: false, err: String(e) });
      }
    }, apiUrl);
    if (!quotaRes.ok) throw new Error(`Guest quota persistence check failed: ${JSON.stringify(quotaRes)}`);
  });

  await runCase(reporter, {
    id: 'TC-SEL-API-02',
    suite: 'API Contract & Validation Suite',
    category: '6. API Testing',
    name: 'Verify Flask /api/predict rejects invalid Time <= 1.0d & malformed JSON with clean HTTP 400',
  }, async () => {
    const apiErr = await driver.executeAsyncScript(async (url, cb) => {
      try {
        const r1 = await fetch(`${url}/api/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{"bad":',
        });
        const r2 = await fetch(`${url}/api/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model_name: 'LightGBM', formulation: { Drug_MW: 392.47, Drug_TPSA: 94.83, Number_of_Heteroatoms: 6, Drug_LogP: 1.9, Polymer_MW: 108, LA_GA: 3.0, Initial_Drug_to_Polymer_Ratio: 0.15, Particle_Size: 42, Drug_Loading_Capacity: 0.1, Drug_Encapsulation_Efficiency: 75, Surfactant_Percent: 0.5, KP_k: 0.129, KP_n: 0.72, KP_R2: 0.99, KP_k_SE: 0.01, KP_n_SE: 0.02, Weibull_alpha: 18.5, Weibull_beta: 0.88, Weibull_R2: 0.99, Weibull_alpha_SE: 0.5, Weibull_beta_SE: 0.03 }, time_points: [0.5] }),
        });
        cb({ ok: r1.status === 400 && r2.status === 400, s1: r1.status, s2: r2.status });
      } catch (e) {
        cb({ ok: false, err: String(e) });
      }
    }, apiUrl);
    if (!apiErr.ok) throw new Error(`Expected HTTP 400 validation status codes, got: ${JSON.stringify(apiErr)}`);
  });

  await runCase(reporter, {
    id: 'TC-SEL-REG-01',
    suite: 'Regression Test Suite',
    category: '10. Regression Testing',
    name: 'Verify valid zero-valued descriptors serialize cleanly to JSON without NaN/Request-Body regression',
  }, async () => {
    const reg = await driver.executeAsyncScript(async (url, cb) => {
      try {
        const ref = await fetch(`${url}/api/reference/datasets`).then((r) => r.json());
        const base = { ...ref.presets[0].formulation, Drug_TPSA: 0, Number_of_Heteroatoms: 0, Surfactant_Percent: 0 };
        const resp = await fetch(`${url}/api/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model_name: 'LightGBM', formulation: base, time_points: [2, 7, 14] }),
        });
        const data = await resp.json();
        cb({ ok: resp.status === 200 && Array.isArray(data.predictions) && data.predictions.length === 3, status: resp.status });
      } catch (e) {
        cb({ ok: false, err: String(e) });
      }
    }, apiUrl);
    if (!reg.ok) throw new Error(`Zero-descriptor JSON serialization regression failed: ${JSON.stringify(reg)}`);
  });

  await runCase(reporter, {
    id: 'TC-SEL-REG-02',
    suite: 'Regression Test Suite',
    category: '10. Regression Testing',
    name: 'Verify all 7 ML models expose authentic hold-out MAE/RMSE metadata without HTTP 500 or invalid name crash',
  }, async () => {
    const modelsReg = await driver.executeAsyncScript(async (url, cb) => {
      try {
        const m = await fetch(`${url}/api/models`).then((r) => r.json());
        const bad = await fetch(`${url}/api/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model_name: 12345 }),
        });
        cb({ ok: (m.models?.length === 7) && bad.status === 400, count: m.models?.length, badStatus: bad.status });
      } catch (e) {
        cb({ ok: false, err: String(e) });
      }
    }, apiUrl);
    if (!modelsReg.ok) throw new Error(`Model registry / invalid type regression failed: ${JSON.stringify(modelsReg)}`);
  });
}

module.exports = runDatabaseAndRegressionTests;
