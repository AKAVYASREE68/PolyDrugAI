# PolyDrug AI — Deployment Guide

**Deployment Rule:** Preserve `original_source/`, `original-repo/`, `.pkl` models, and `standardized_df.pkl` untouched. Never commit `web/.env`, `backend/.env`, `google-services.json`, or signing keystores to Git.

---

## 1. Backend Deployment — Render (`https://polydrug-ai-backend.onrender.com`)

- **Repository Root:** `.` (PolyDrugAI root, including `original_source` submodule!)
- **Build & Start (`render.yaml`):**
  - `buildCommand`: `pip install --no-cache-dir -r backend/requirements.txt`
  - `startCommand`: `gunicorn --chdir . --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 120 backend.wsgi:app`
  - `healthCheckPath`: `/api/health`
- **Required Render Environment Variables:**
  - `PYTHON_VERSION=3.11.9`
  - `FIREBASE_PROJECT_ID=polydrugai`
  - `SUPABASE_URL=https://oiswayqphopjvybxfhry.supabase.co`
  - `SUPABASE_BUCKET=polydrug-reports`
  - `SUPABASE_SECRET_KEY=<Supabase server secret key>`
  - `ALLOWED_ORIGINS=https://polydrugai.netlify.app` *(no trailing slash; `settings.py` also strips trailing `/`)*
  - `POLYDRUG_GUEST_SECRET=<32+ char random secret for signed guest tokens across restarts>`

---

## 2. Frontend Deployment — Netlify (`https://polydrugai.netlify.app/`)

- **Root / Base Directory:** `web`
- **Build Config ([web/netlify.toml](file:///D:/New%20Folder/PolyDrugAI/web/netlify.toml)):**
  - `command = "npm run build"`, `publish = "dist"`, `NODE_VERSION = "20"`
  - `SECRETS_SCAN_OMIT_KEYS` safelists public `VITE_*` client keys so Netlify Secrets Scanner allows Vite builds embedding Firebase config.
  - SPA fallback rewrite `/* -> /index.html` (`200`).
- **Required Netlify Environment Variables:**
  - `VITE_API_BASE_URL=https://polydrug-ai-backend.onrender.com`
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`

---

## 3. Firebase & Supabase Setup

1. **Firebase Authorized Domains:** Add `polydrugai.netlify.app` under **Authentication -> Settings -> Authorized domains** and enable **Email/Password** + **Google** sign-in providers.
2. **Deploy Hardened Firestore Rules & Indexes:**
   ```powershell
   cd "D:\New Folder\PolyDrugAI\firebase"
   firebase deploy --only firestore:rules,firestore:indexes
   ```
3. **Android Google Sign-In SHA-1 Registration:** Register your debug/release keystore SHA-1 fingerprints in **Firebase Console -> Project Settings -> Android App (`com.polydrugai.app`)**, re-download `android/app/google-services.json`, and verify `oauth_client` contains the Android + Web (type 3) OAuth clients.
4. **Supabase Bucket Policies:** Apply [supabase_storage_policies.sql](file:///D:/New%20Folder/PolyDrugAI/firebase/supabase_storage_policies.sql) ensuring `polydrug-reports` remains private (`public = false`, `15728640` bytes, `application/pdf`).

---

## 4. Android Production Release

- Default `POLYDRUG_API_URL` in [android/app/build.gradle.kts](file:///D:/New%20Folder/PolyDrugAI/android/app/build.gradle.kts) points to `https://polydrug-ai-backend.onrender.com`.
- Build release AAB/APK cleanly with a separate signing keystore outside Git (`.\gradlew.bat assembleRelease bundleRelease`).
