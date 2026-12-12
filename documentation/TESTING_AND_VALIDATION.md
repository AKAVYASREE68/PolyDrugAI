# Testing & Validation Report – PolyDrug AI

All checks below were executed after the final code edits for each module.

---

## 1. Python ML & Supabase Report Storage Test Suite (`PolyDrugAI/tests/`)

- **Command:** `PolyDrugAI\.venv\Scripts\python.exe -m pytest PolyDrugAI/tests -v`
- **Result:** **`20 passed in 15.83s`** (0 skipped, 0 failed)
- **Verified Coverage:**
  - `test_ml_parity.py` (8 tests): 212-feature alignment (`selected_features_global`) and float parity (`rtol=1e-6, atol=1e-6`) across all 7 original `.pkl` models.
  - `test_api.py` (6 tests): `/api/health`, `/api/models`, `/api/reference/datasets`, `/api/reference/formulations/264`, `/api/predict`, `/api/compare`, and `400`/`404` validation checks.
  - `test_supabase_reports.py` (6 tests, using in-memory Supabase Storage HTTP mock & mock Firebase ID token verifier):
    - `test_upload_list_download_signed_url_and_delete_pdf`: Verified `201` upload to `{uid}/{reportId}.pdf`, listing, streaming PDF download, signed URL generation, and deletion.
    - `test_invalid_pdf_and_size_over_15mb_rejected`: Verified `400` on invalid extension/MIME/missing `%PDF-` magic header/path traversal (`../`), and `413` on files `> 15 MB`.
    - `test_missing_and_invalid_firebase_tokens_rejected`: Verified `401` on missing or invalid Bearer tokens across all `/api/reports*` endpoints.
    - `test_cross_user_access_rejected_and_admin_allowed`: Verified `403` when non-admin user requests another UID and `404` on isolated path lookup, while verified admin access succeeds.
    - `test_supabase_timeout_unavailable_and_missing_secret`: Verified `504` on timeout, `502` on upstream unavailability, and `503` when `SUPABASE_SECRET_KEY` is unconfigured.
    - `test_firestore_metadata_schema_consistency`: Verified upload metadata matches `reports` Firestore schema (`reportId`, `ownerUid`, `fileName`, `storagePath`, `contentType`, `fileSize`, `predictionId`).

---

## 2. Live Supabase Bucket Public-Access Posture Probe

- **Probed:** `https://oiswayqphopjvybxfhry.supabase.co` without any secret key
- **Observed Responses:**
  - `GET /storage/v1/bucket/polydrug-reports` (no auth) -> `400 InvalidRequest` (`headers must have required property 'authorization'`)
  - `GET /storage/v1/object/public/polydrug-reports/test.pdf` -> `400 NoSuchBucket` (`Bucket not found` on public route)
- **Gap Noted:** Server-side authenticated bucket inspection (`GET /api/reports/storage-status`) and live end-to-end Supabase file upload require setting `SUPABASE_SECRET_KEY` in `PolyDrugAI/backend/.env`.

---

## 3. React + Vite Web Application Build (`PolyDrugAI/web/`)

- **Toolchain:** Node.js `v26.15.0`, npm `11.21.3`
- **Command:** `npm.cmd run build` (`vite build`)
- **Result:** **Exit code `0`** (`2294 modules transformed`, built in `32.03s`)
- **Coverage:** Updated [ReportsPage.jsx](file:///d:/New%20Folder/PolyDrugAI/web/src/pages/ReportsPage.jsx), [api.js](file:///d:/New%20Folder/PolyDrugAI/web/src/services/api.js), and [ResearchContext.jsx](file:///d:/New%20Folder/PolyDrugAI/web/src/context/ResearchContext.jsx) for Flask-proxied Supabase PDF upload with progress bar, listing, download, delete, and Firestore `reports` metadata sync.

---

## 4. Native Kotlin Android Build & Unit Tests (`PolyDrugAI/android/`)

- **Toolchain:** Gradle `8.4`, JDK `17`, Android SDK `compileSdk 34`
- **Command:** `gradle.bat testDebugUnitTest assembleDebug --no-daemon`
- **Result:** **`BUILD SUCCESSFUL in 1m 29s`** (`41 actionable tasks: 11 executed, 30 up-to-date`)
- **Verified Outputs:**
  - `testDebugUnitTest`: Passed (`PolyDrugValidationTest`, including Firestore fallback/timeout and `ReportRecord` metadata validation)
  - `assembleDebug`: Produced `PolyDrugAI/android/app/build/outputs/apk/debug/app-debug.apk`
  - **Native Report Features:** [PdfReportGenerator.kt](file:///d:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/utils/PdfReportGenerator.kt), multipart upload/download/delete in [RetrofitClient.kt](file:///d:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/data/remote/RetrofitClient.kt), Firestore metadata sync in [FirebaseRepository.kt](file:///d:/New%20Folder/PolyDrugAI/android/app/src/main/java/com/polydrugai/app/data/firebase/FirebaseRepository.kt), and UI controls in `ResultsAndComparisonScreen.kt` & `CatalogAndHistoryScreen.kt`.

---

## 5. Pristine Original Repository Check

- `git -C PolyDrugAI/original_source status` -> `nothing to commit, working tree clean`
- `git -C original-repo status` -> `nothing to commit, working tree clean`
