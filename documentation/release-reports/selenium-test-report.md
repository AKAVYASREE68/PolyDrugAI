# PolyDrug AI — Selenium Web E2E Test Report (Artifact Status Notice)

**Status:** **NOT EXECUTED / ARTIFACT UNAVAILABLE AS LOCAL FILE**  
**Checked Date:** 2026-12-13

---

## 1. Artifact Recovery Findings

- Searched `D:\New Folder\`, `C:\Users\kavya\.gemini\antigravity\`, `AppData`, `Desktop`, `Documents`, and `Downloads` for `selenium-test-report` or Selenium WebDriver test suites for **PolyDrug AI**.
- **Result:** No Selenium script or generated `selenium-test-report` file exists on local disk for PolyDrug AI. *(An unrelated Selenium report exists under `Downloads\AI_Hybrid_IDS_IPS_WebApp (1)\` for a different project and was intentionally excluded.)*
- Per release integrity rules, **no fabricated browser E2E test counts were generated**.

---

## 2. Available Web Verification (Actual Executed Evidence)

While automated Selenium browser tests have not been executed against `https://polydrugai.netlify.app` or `http://localhost:5173`, the following verification ran cleanly on `2026-12-13`:

- **Production Bundle Build:** `npm.cmd run build` (`vite v6.4.6`) transformed `2302` modules into `web/dist/` (`9.71s`) with route-level code splitting and zero secrets or `localhost` endpoints in output assets.
- **API Client & Payload Validation Checks (`verify_api_js.cjs`):** Confirmed `serializeJsonPayload` and `PredictionPage.jsx` `buildValidatedFormulationPayload` preserve valid `0` inputs and reject empty strings, booleans, `NaN`, `Infinity`, `-Infinity`, `undefined`, and circular objects, while preserving `Content-Type: application/json`.
- **Local Flask API Integration:** Verified `POST http://127.0.0.1:5000/api/predict` with Medium Release Preset (`#107`, `LightGBM`, `212` features) returns `HTTP 200`, and malformed/`text/plain` requests return informative `HTTP 400` errors.

---

## 3. Pending Manual / Automated Browser Verification

- Live Google OAuth popup & redirect sign-in on `/login` and `/register` (requires interactive Chrome session).
- Live end-to-end Netlify + Render workflow verification once `main` (`4e978f5`) is deployed to Netlify & Render with synced environment variables.
