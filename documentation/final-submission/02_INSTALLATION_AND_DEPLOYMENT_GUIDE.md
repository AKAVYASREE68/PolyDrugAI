# 02 — Installation, Web Deployment & Native Android Guide

## 1. Prerequisites
- **Python:** `3.11.x` (pinned to `scikit-learn==1.6.1` for pickle compatibility)
- **Node.js & npm:** Node `20+` LTS
- **Java & Android SDK:** JDK `17` (`JAVA_HOME` pointing to JDK 17), Android SDK (`compileSdk 34`)
- **Cloud Accounts:** Firebase project (`polydrugai`), Supabase project (`PolyDrugAI-Storage`), Netlify, Render

---

## 2. Local Installation & Execution

### A. Python Flask Backend (`backend/`)
```powershell
cd "D:\New Folder\PolyDrugAI"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
```
Copy `backend/.env.example` to `backend/.env` (never commit `.env`) and populate `SUPABASE_SECRET_KEY`. Start local API at `http://127.0.0.1:5000`:
```powershell
.\.venv\Scripts\python.exe backend\app.py
```

### B. React + Vite Frontend (`web/`)
```powershell
cd "D:\New Folder\PolyDrugAI\web"
npm install
```
Configure `web/.env` (for production build keys) and `web/.env.development.local` (`VITE_API_BASE_URL=http://127.0.0.1:5000` for local Flask dev), then start:
```powershell
npm run dev
```

---

## 3. Production Deployment Guide (Netlify + Render + Firebase + Supabase)

### Render Backend (`polydrug-ai-backend`)
- **Root Directory:** repository root (`PolyDrugAI/`) with submodules checked out so `original_source/outputs_v2_concise/` is readable.
- **Build Command:** `pip install -r backend/requirements.txt`
- **Start Command:** `gunicorn backend.wsgi:app --workers 1 --threads 4 --timeout 120`
- **Required Env Vars:**
  - `FIREBASE_PROJECT_ID=polydrugai`
  - `ALLOWED_ORIGINS=https://polydrugai.netlify.app`
  - `SUPABASE_URL=https://oiswayqphopjvybxfhry.supabase.co`
  - `SUPABASE_BUCKET=polydrug-reports`
  - `SUPABASE_SECRET_KEY=<server-secret-only>`
  - `POLYDRUG_GUEST_SECRET=<strong-random-hex>`

### Netlify Frontend (`polydrugai.netlify.app`)
- **Base Directory:** `web`
- **Build Command:** `npm run build`
- **Publish Directory:** `dist`
- **Env Vars:** `VITE_API_BASE_URL=https://polydrug-ai-backend.onrender.com` and the 7 `VITE_FIREBASE_*` keys (`SECRETS_SCAN_OMIT_KEYS` configured in `web/netlify.toml`).

### Firebase & Supabase
- Deploy [firebase/firestore.rules](file:///D:/New%20Folder/PolyDrugAI/firebase/firestore.rules) & [firebase/firestore.indexes.json](file:///D:/New%20Folder/PolyDrugAI/firebase/firestore.indexes.json).
- Verify `polydrugai.netlify.app` is listed under **Firebase Console → Authentication → Settings → Authorized domains** and Google provider is enabled.
- Verify Supabase bucket `polydrug-reports` has `public = false`, `15 MB` limit, `application/pdf` MIME, and policies from [supabase_storage_policies.sql](file:///D:/New%20Folder/PolyDrugAI/firebase/supabase_storage_policies.sql).

---

## 4. Native Android Installation & Signing Fingerprints (`android/`)

### Verified Gradle & Debug Keystore Info
- **Gradle Wrapper:** `Gradle 8.4` (`./gradlew --version` verified on `JDK 17.0.12`)
- **Build Debug APK & Unit Tests:**
  ```powershell
  $env:JAVA_HOME = "C:\Program Files\Java\jdk-17"
  cd "D:\New Folder\PolyDrugAI\android"
  .\gradlew.bat testDebugUnitTest assembleDebug --no-daemon
  ```
- **Output Debug APK:** `android/app/build/outputs/apk/debug/app-debug.apk`
- **Verified Debug Signing Fingerprints (`.\gradlew.bat signingReport`):**
  - **Debug SHA-1:** `52:32:02:97:7E:9F:4D:29:0F:B2:EB:84:9F:BD:6C:64:57:D2:D4:1B`
  - **Debug SHA-256:** `53:91:1A:05:B7:A1:88:B9:65:E6:02:4C:C9:B5:7C:41:65:E1:55:4E:35:B9:CF:C8:C0:85:CC:3A:32:6A:E1:20`
  - **Release Signing:** Not configured (`Variant: release Config: null`). Do **not** distribute unsigned debug APKs as production store releases.

### Enabling Native Android Google Sign-In (Manual Firebase Console Steps)
1. Open **Firebase Console → Project Settings (`polydrugai`) → Your Android App (`com.polydrugai.app`)**.
2. Click **Add fingerprint** and paste the Debug **SHA-1** and **SHA-256** above (and add Release SHA-1/SHA-256 once a release keystore is created).
3. Download the updated `google-services.json` (which will now populate `"oauth_client"` and generate `default_web_client_id` during build) and replace `android/app/google-services.json`.
4. Rebuild with `.\gradlew.bat assembleDebug` and install onto a physical device (`adb install -r app/build/outputs/apk/debug/app-debug.apk`).
