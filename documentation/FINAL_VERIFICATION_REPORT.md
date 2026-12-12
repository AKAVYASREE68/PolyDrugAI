# Final Verification Report – PolyDrug AI

**Verification Date:** 2026-12-12  
**Project Root:** `D:\New Folder\PolyDrugAI`  
**Original ML Preservation:** `PolyDrugAI/original_source` and `original-repo` remain completely untouched (`nothing to commit, working tree clean`).

---

## 1. Live vs. Mocked Test Distinction

- **Live Services Tested:**
  - **Firebase Authentication (`polydrugai`):** Live Email/Password registration, sign-in, ID token minting, and test user deletion.
  - **Firebase Cloud Firestore (`polydrugai`, `(default)` database):** Live document writes, composite-index queries (`ownerUid ASC, createdAt DESC`), and live `firestore.rules` enforcement (`PERMISSION_DENIED` / `403`).
  - **Python Flask Backend (`http://127.0.0.1:5000`):** Live server running all 7 original `.pkl` models and `/api/reports*` endpoints.
  - **React Web Server (`http://localhost:5173`):** Live Vite dev server responding `HTTP 200`.
  - **Supabase Storage (`https://oiswayqphopjvybxfhry.supabase.co`):** Live unauthenticated security posture check + live Flask `503 storage_unconfigured` verification (live upload/download/delete could not execute against Supabase because `SUPABASE_SECRET_KEY` is not set in `PolyDrugAI/backend/.env` or environment).
- **Mocked / Unit / Build Checks:**
  - `tests/test_supabase_reports.py`: Uses an in-memory HTTP session mock (`InMemorySupabaseSession`) and deterministic token verifier (`fake_verify_token`) to exercise Supabase upload/list/download/signed-url/delete, 15 MB limits, `%PDF-` magic checks, timeouts, and cross-user isolation without live `SUPABASE_SECRET_KEY`.
  - `tests/test_ml_parity.py` & `tests/test_api.py`: Run directly against the 7 original `.pkl` files and `standardized_df.pkl`.
  - Android `testDebugUnitTest` & `assembleDebug`: Compiled and executed unit tests + APK packaging locally (`adb devices` reported 0 attached devices/emulators, so live Android UI interaction on an emulator was not run).

---

## 2. Complete Workflow Verification Matrix (Steps 1–11)

| Step | Workflow Requirement | Live Result | Mocked / Unit Result | Evidence |
|---|---|---|---|---|
| **1** | Researcher logs in using Firebase Auth | **PASS (Live)** | N/A | `createUserWithEmailAndPassword`, `signOut`, `signInWithEmailAndPassword` passed (`uidA=zAkKQZk29aND5VDOh3TCoI92FLq2`, `uid=3pOZ665CPNe4S1chy4TMTKDP71T2`). |
| **2** | Actual ML prediction using Flask backend | **PASS (Live)** | **PASS** (`14/14` parity/API) | Live `POST /api/predict` (`LightGBM`, Medium preset) returned `200 OK`: `2d=40.3314%`, `7d=74.3201%`, `14d=81.4271%`, `28d=95.1134%`. |
| **3** | Prediction saved & loaded in Firestore history | **PASS (Live)** | N/A | Live `POST .../predictions` returned `HTTP 200`; `addDoc` + indexed `where('ownerUid') + orderBy('createdAt', 'desc')` returned `count=1`. |
| **4** | Generate PDF research report | **PASS (Live `jsPDF`)** | **PASS** (Android unit/compile) | `jsPDF` generated valid `3,313`-byte PDF (`%PDF-` header `true`); Android `PdfReportGenerator.kt` compiled and tested. |
| **5** | Upload PDF through Flask to private Supabase | **BLOCKED (`HTTP 503`)** | **PASS (Mocked `201`)** | Live Flask returned `503 storage_unconfigured` because `SUPABASE_SECRET_KEY` is unset; mocked test verified `201` upload to `{uid}/{reportId}.pdf`. |
| **6** | Verify report metadata saved in Firestore | **PASS (Live)** | **PASS** (`test_firestore_metadata_schema_consistency`) | Live `PATCH .../databases/(default)/documents/reports/{reportId}` returned `HTTP 200 SAVED`. |
| **7** | List previously uploaded reports | **BLOCKED (`HTTP 503`)** | **PASS (Mocked `200`)** | Live Flask returned `503 storage_unconfigured` (missing `SUPABASE_SECRET_KEY`); mocked test verified `GET /api/reports` `200 OK`. |
| **8** | Download an existing report | **BLOCKED (`HTTP 503`)** | **PASS (Mocked `200`)** | Live Flask returned `503 storage_unconfigured`; mocked test verified `GET /api/reports/<id>/download` streamed exact PDF bytes. |
| **9** | Delete report in Supabase & Firestore | **BLOCKED on Supabase (`503`) / PASS on Firestore** | **PASS (Mocked `200`)** | Live Firestore `DELETE` succeeded (`200`); live Flask `DELETE /api/reports/<id>` returned `503 storage_unconfigured` without `SUPABASE_SECRET_KEY`. |
| **10** | Another researcher cannot access report | **PASS (Live `403` / `PERMISSION_DENIED`)** | **PASS (Mocked `403`/`404`)** | Researcher B received **HTTP `403`** on Flask `GET /api/reports/{id}/download?ownerUid={uidA}` and **HTTP `403`** (`PERMISSION_DENIED`) on Firestore `reports/{id}`, `users/{uidA}`, and `predictions/{id}`. Role self-escalation (`role -> admin`) also returned **HTTP `403` (`permission-denied`)**. |
| **11** | Missing credentials & service failures handled safely | **PASS (Live)** | **PASS** (`test_supabase_reports.py`, `PolyDrugValidationTest`) | Live Flask returned `401` (missing token), `401` (invalid JWT), `400` (missing `%PDF-` header), and `503` (unconfigured Supabase secret). Mocked tests verified `413` (`>15 MB`), `504` (timeout), `502` (unavailable), and Android Firestore timeout/error fallback. |

---

## 3. Build & Automated Test Suite Summary

| Component | Command | Result |
|---|---|---|
| **Backend (`pytest`)** | `PolyDrugAI\.venv\Scripts\python.exe -m pytest PolyDrugAI/tests -v` | **`20 passed in 6.52s`** |
| **React Web (`vite build`)** | `npm.cmd run build` | **Exit `0` (`2294 modules transformed`, `19.29s`)** |
| **Native Android (`Gradle`)** | `gradle.bat testDebugUnitTest assembleDebug --no-daemon` | **`BUILD SUCCESSFUL in 18s` (`43 actionable tasks`)** |
| **Original ML Repo** | `git -C PolyDrugAI/original_source status` & `git -C original-repo status` | **`nothing to commit, working tree clean`** |

---

## 4. Remaining Limitations

1. **Missing `SUPABASE_SECRET_KEY` on Local Backend:** Live Supabase Storage upload, list, signed URL, stream download, and delete cannot execute until `SUPABASE_SECRET_KEY` is added to `PolyDrugAI/backend/.env` (and Render environment variables) and the Flask backend is restarted.
2. **Android Emulator Not Booted:** `adb devices` reported zero attached devices; native Android Kotlin unit tests and `assembleDebug` passed, while interactive UI verification on the `Pixel_6` AVD or a physical device remains to be executed manually.
3. **Admin Sign-In Live Check:** Non-admin enforcement (`403` blocking `role -> admin` self-escalation, blocking `users` list, blocking cross-user reads) was verified live. Full admin dashboard UI verification requires promoting one user's `role` to `"admin"` in Firebase Console (`users/{uid}`).
4. **Scientific Model Limitations Preserved:** All predictions remain constrained to PLGA microparticles (`LA:GA 1.0–5.67`) at `Time > 1.0` day without SHAP or uncertainty intervals, per [SCIENTIFIC_LIMITATIONS.md](file:///d:/New%20Folder/PolyDrugAI/documentation/SCIENTIFIC_LIMITATIONS.md).
