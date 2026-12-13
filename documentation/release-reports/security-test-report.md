# PolyDrug AI — Security Test & Verification Report

**Generated Date:** 2026-12-13  
**Verified Commit:** `4e978f5` (`main`)

> **Artifact Note:** The referenced Antigravity runtime artifact `security-test-report` could not be recovered as a standalone file from local storage. This report compiles **only genuinely executed security tests, static rule audits, and credential hygiene scans** verified against the repository.

---

## 1. Automated Security Test Results (`pytest`)

Executed via `.\.venv\Scripts\python.exe -m pytest tests/test_security_sprint1.py tests/test_supabase_reports.py -v` (also included in [artifacts/pytest-results.xml](./artifacts/pytest-results.xml)):

### `tests/test_security_sprint1.py` — 5 Passed, 0 Failed, 0 Skipped
1. `test_empty_firebase_project_id_rejected` — Startup fails closed (`ValueError`) when `FIREBASE_PROJECT_ID` is empty.
2. `test_standardized_admin_authorization_and_cross_user_isolation` — Verifies custom-claim and Firestore `users/{uid}.role` admin resolution, `403` cross-user isolation for researchers, and self-demotion guardrails.
3. `test_request_size_limits_and_streaming_upload_download` — Enforces `MAX_JSON_REQUEST_BYTES` (`1 MB`), `MAX_CONTENT_LENGTH` (`16 MB`), `64 KB` chunked upload validation (`413` abort), and streaming download behavior.
4. `test_api_rate_limiting_enforced_with_headers_and_preflight_exempt` — Enforces sliding-window `429` limits (`Retry-After`, `X-RateLimit-*` headers) while exempting CORS `OPTIONS` preflight requests.
5. `test_firestore_rules_harden_owner_uid_immutability_and_admin_standardization` — Verifies [firestore.rules](file:///D:/New%20Folder/PolyDrugAI/firebase/firestore.rules) enforces `isOwnerUidImmutable()` across `drugs`, `polymers`, `formulations`, `predictions`, and `reports`, and requires matching document/report IDs.

### `tests/test_supabase_reports.py` — 7 Passed, 0 Failed, 0 Skipped
1. `test_upload_list_download_signed_url_and_delete_pdf` — Private per-UID path `{uid}/{reportId}.pdf` isolation (`401`/`403`/delete consistency).
2. `test_invalid_pdf_and_size_over_15mb_rejected` — Rejects non-`.pdf` extensions, non-`application/pdf` MIME, missing `%PDF-` magic header, path traversal (`../`), and >15 MB uploads (`413`).
3. `test_missing_and_invalid_firebase_tokens_rejected` — Rejects missing, malformed, or invalid Firebase Bearer tokens (`401`) across all `/api/reports*` endpoints.
4. `test_cross_user_access_rejected_and_admin_allowed` — Rejects researcher cross-user access (`403` / isolated `404`), permits verified admin access.
5. `test_supabase_timeout_unavailable_and_missing_secret` — Safe HTTP `504`, `502`, and `503` handling on timeouts/outages/unconfigured secret without leaking secret details.
6. `test_firestore_metadata_schema_consistency` — Verifies metadata parity with `reports/{reportId}` schema.
7. `test_storage_status_diagnostics_and_dotenv_bom_loading` — Verifies `/api/reports/storage-status` diagnostics return booleans only with zero leaked key material.

---

## 2. Secret & Credential Hygiene Scan

- **Git Commit Audit (`4e978f5`):**
  - Scanned all tracked files (`git ls-files` / `secret_scan.py`): **0** exposed `sb_secret_` keys, service-role JWTs, or PEM private keys.
  - Verified `6692e90` (historical local commit caught by GitHub `GH013`) is excluded from `origin/main` history.
  - [backend/.env.example](file:///D:/New%20Folder/PolyDrugAI/backend/.env.example) contains placeholder `SUPABASE_SECRET_KEY=your_supabase_secret_key_here`.
  - `.env`, `web/.env`, `web/.env.development.local`, `backend/.env`, `google-services.json`, and keystores are excluded via `.gitignore`.
- **Built React Bundle (`web/dist/`):** Verified zero occurrences of `SUPABASE_SECRET`, `BEGIN PRIVATE KEY`, or `localhost:5000` / `10.0.2.2`.
- **Supabase Bucket Verification:** Authenticated server-side `inspect_bucket()` confirmed `polydrug-reports` is private (`public: False`, `15 MB` cap, `application/pdf` only).

---

## 3. Known Security Limitations

1. **Process-Local Rate Limiter:** `SlidingWindowRateLimiter` stores windows in process memory (appropriate for single-worker Render; multi-worker scaling requires external Redis/shared store).
2. **Firebase Rules Deployment:** Latest `firebase/firestore.rules` updates in `main` must be deployed via `firebase deploy --only firestore:rules` before live production verification.
3. **Android Release Signing & OAuth:** No release keystore is configured in `android/app/build.gradle.kts`, and `google-services.json` `oauth_client` is empty pending SHA-1 + Web Client ID registration.
