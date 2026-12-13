# PolyDrug AI — Node.js Selenium WebDriver E2E & 11-Category QA Suite

Standalone Node.js automation suite using `selenium-webdriver` (Chrome Headless) and `exceljs` covering all 11 testing categories across the PolyDrug AI React application:

1. Functional Testing
2. UI/UX Testing
3. Compatibility Testing (Desktop `1440x900`, Tablet `768x1024`)
4. Performance Testing (`DOMContentLoaded` & `LoadEventEnd`)
5. Security Testing (Protected route guards & zero secret leakage)
6. API Testing (`/api/health`, `/api/models`, `/api/predict`)
7. Database / Persistence Testing (`localStorage` theme & session persistence)
8. Accessibility Testing (`h1`, button labels, zero broken images, keyboard `Tab` focus)
9. Mobile-Specific Testing (`390x844` touch viewport overflow check)
10. Regression Testing (Recharts SVG rendering, zero JSON serialization regression)
11. End-to-End (E2E) Testing (Complete Landing -> Login -> Guest `#107` 5-Step Wizard -> Results flow)

## Run Locally

```powershell
cd "D:\New Folder\PolyDrugAI\tests\selenium-web-js"
npm install
npm test
```

## Outputs (`reports/`)
- `PolyDrugAI_Selenium_Web_Report.xlsx` (5-sheet Excel analysis with Excel formulas)
- `selenium-web-results.json`
- `selenium-web-report.md`
