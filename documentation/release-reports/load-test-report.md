# PolyDrug AI — Load Test Report (Artifact Status Notice)

**Status:** **NOT EXECUTED / ARTIFACT UNAVAILABLE AS LOCAL FILE**  
**Checked Date:** 2026-12-13

---

## 1. Artifact Recovery Findings

- Searched `D:\New Folder\`, `C:\Users\kavya\.gemini\antigravity\`, `AppData`, `Desktop`, `Documents`, and `Downloads` for `load-test-report`, Locust, k6, JMeter, or Artillery test scripts/outputs for **PolyDrug AI**.
- **Result:** No load-testing script or generated `load-test-report` file exists on local disk for PolyDrug AI. *(An unrelated baseline load test report exists under `Downloads\AI_Hybrid_IDS_IPS_WebApp (1)\` for a different project and was intentionally excluded.)*
- Per release integrity rules, **no synthetic throughput, RPS, or percentile latency figures were generated**.

---

## 2. Verified Backend Capacity & Protection Controls (Unit-Tested)

Although concurrency/stress benchmarking against Render (`https://polydrug-ai-backend.onrender.com`) has not been executed, the Flask backend implements and unit-tests the following resource protections (`tests/test_security_sprint1.py`, `tests/test_scientific_and_quotas.py`):

- **Payload Caps (`backend/config/settings.py`):**
  - `MAX_JSON_REQUEST_BYTES`: `1 MB` on `/api/predict` and `/api/compare` (`HTTP 413`)
  - `MAX_REQUEST_CONTENT_BYTES`: `16 MB` global max / `15 MB` PDF stream validation (`64 KB` chunks)
- **Sliding-Window Rate Limiting (`backend/services/rate_limiter.py`):**
  - Predict/Compare scope: `30` requests / `60s` (`HTTP 429` + `Retry-After`)
  - Reports/Admin scope: `20` requests / `60s`
  - Read scope: `120` requests / `60s`
- **Cold-Start Consideration:** Render free-tier instances sleep after inactivity (`~30–60s` cold wake). Client health checks handle wake latency gracefully.

---

## 3. Recommended Load Verification

Run a targeted k6 or Locust benchmark against a staging Render worker (testing `/api/health`, `/api/predict` across 7 models, and rate-limiter `429` thresholds) and archive the raw JSON/HTML summary here before general availability.
