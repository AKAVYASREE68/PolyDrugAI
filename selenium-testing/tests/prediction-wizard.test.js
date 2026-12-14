const { By, until } = require('selenium-webdriver');
const runCase = require('../utils/runCase');

async function runPredictionWizardTests(driver, baseUrl, reporter) {
  const suite = 'Prediction Wizard Suite';

  await runCase(reporter, {
    id: 'TC-SEL-PRED-01',
    suite,
    category: '1. Functional Testing',
    name: 'Verify Preset selection loads Medium Preset (#107) descriptors cleanly',
  }, async () => {
    await driver.get(`${baseUrl}/predict`);
    const medBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Load Medium Preset')]")), 8000);
    await medBtn.click();
    const mwInput = await driver.findElement(By.css('input[type="number"]'));
    const val = await mwInput.getAttribute('value');
    if (!val || Number.isNaN(Number(val))) throw new Error(`Invalid MW descriptor value: ${val}`);
  });

  await runCase(reporter, {
    id: 'TC-SEL-PRED-02',
    suite,
    category: '1. Functional Testing',
    name: 'Verify multi-step wizard navigation from Step 1 through Step 5 ML Selection',
  }, async () => {
    for (let step = 0; step < 4; step += 1) {
      const nextBtn = await driver.wait(until.elementLocated(By.xpath("//button[contains(.,'Next Step')]")), 8000);
      await nextBtn.click();
    }
    await driver.wait(until.elementLocated(By.xpath("//*[contains(.,'Step 5: Review Formulation & Select ML Models')]")), 8000);
  });

  await runCase(reporter, {
    id: 'TC-SEL-PRED-03',
    suite,
    category: '1. Functional Testing',
    name: 'Verify LightGBM primary model selector & scientific PLGA Time > 1.0d notice present',
  }, async () => {
    const bodyText = await driver.findElement(By.tagName('body')).getText();
    if (!bodyText.includes('LightGBM') || !bodyText.includes('PLGA')) {
      throw new Error('Expected LightGBM & PLGA scientific metadata on Step 5');
    }
  });
}

module.exports = runPredictionWizardTests;
