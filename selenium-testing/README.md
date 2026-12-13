# PolyDrug AI — Node.js Selenium WebDriver Automation Suite

Mirrors the modular layout (`runner.js`, `utils/`, `reporters/excelReporter.js`, `tests/*.test.js`) cleanly adapted for PolyDrug AI.

## Modules Covered
1. `tests/auth.test.js`
2. `tests/dashboard.test.js`
3. `tests/prediction-wizard.test.js`
4. `tests/results-visualization.test.js`
5. `tests/catalog-security.test.js`
6. `tests/accessibility-responsive.test.js`
7. `tests/full-e2e.test.js`

## Run
```bash
cd selenium-testing
npm install
node runner.js --headless
```

Generates `Selenium_Web_Test_Report.xlsx` (`Summary & Metrics` and `Execution Details`) and `selenium-results.json`.
