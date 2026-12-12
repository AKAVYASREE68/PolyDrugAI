# PolyDrug AI – Installation & Setup Guide

## Prerequisites
- **Python:** 3.11.x (`PolyDrugAI/.venv` pinned to `scikit-learn==1.6.1`)
- **Node.js & npm:** Node 20+ / 26+ LTS (`web/`)
- **Java & Android SDK:** JDK 17 (`C:\Program Files\Java\jdk-17`) and Android SDK (`compileSdk 34`, `platforms/android-34`)
- **Firebase Project (`polydrugai`):** Firebase Authentication (Email/Password) and Cloud Firestore
- **Supabase Project (`PolyDrugAI-Storage`):** Private Storage bucket `polydrug-reports` (15 MB limit, `application/pdf`)

---

## 1. Python ML & Report Storage Backend (`PolyDrugAI/backend/`)

1. Create/activate the virtual environment and install pinned dependencies:
   ```powershell
   cd "d:\New Folder\PolyDrugAI"
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r backend\requirements.txt
   ```
2. Configure environment variables (copy [backend/.env.example](file:///d:/New%20Folder/PolyDrugAI/backend/.env.example) to `PolyDrugAI/backend/.env`; **never commit `.env`**):
   ```dotenv
   FIREBASE_PROJECT_ID=polydrugai
   SUPABASE_URL=https://oiswayqphopjvybxfhry.supabase.co
   SUPABASE_BUCKET=polydrug-reports
   SUPABASE_SECRET_KEY=<your-server-side-supabase-secret-key>
   SUPABASE_TIMEOUT_SECONDS=15
   ```
3. Run the backend test suite:
   ```powershell
   .\.venv\Scripts\python.exe -m pytest tests -v
   ```
4. Start the shared Flask prediction & report storage API (`http://127.0.0.1:5000`):
   ```powershell
   .\.venv\Scripts\python.exe backend\app.py
   ```
   *Note:* All 7 `.pkl` models and `standardized_df.pkl` are loaded read-only from `PolyDrugAI/original_source/outputs_v2_concise/`.

---

## 2. Supabase Private Storage Setup

1. Ensure bucket `polydrug-reports` in `https://oiswayqphopjvybxfhry.supabase.co` is configured as:
   - **Private** (`public = false`)
   - **Max file size:** `15 MB` (`15728640` bytes)
   - **Allowed MIME type:** `application/pdf`
2. Apply restrictive RLS policies from [supabase_storage_policies.sql](file:///d:/New%20Folder/PolyDrugAI/firebase/supabase_storage_policies.sql) so no public or anonymous policies exist on `storage.objects`.
3. Never expose `SUPABASE_SECRET_KEY` to `web/` or `android/`; all uploads, listings, downloads, and deletions route through Flask after Firebase ID token verification.

---

## 3. Firebase Configuration (`PolyDrugAI/firebase/`)

1. In Firebase Console for `polydrugai`, ensure **Authentication (Email/Password)** and **Cloud Firestore `(default)` database** are enabled.
2. Deploy [firestore.rules](file:///d:/New%20Folder/PolyDrugAI/firebase/firestore.rules) and [firestore.indexes.json](file:///d:/New%20Folder/PolyDrugAI/firebase/firestore.indexes.json).

---

## 4. React + Vite Web Application (`PolyDrugAI/web/`)

1. Configure `PolyDrugAI/web/.env` from [web/.env.example](file:///d:/New%20Folder/PolyDrugAI/web/.env.example) with your Web Firebase keys (`VITE_API_BASE_URL=http://127.0.0.1:5000`). Do **not** add any Supabase keys to `web/.env`.
2. Install dependencies and start dev server or production build:
   ```powershell
   cd "d:\New Folder\PolyDrugAI\web"
   npm.cmd install
   npm.cmd run dev      # http://localhost:5173
   npm.cmd run build    # outputs web/dist/
   ```

---

## 5. Native Kotlin Android Application (`PolyDrugAI/android/`)

1. Place your downloaded `google-services.json` (`com.polydrugai.app`) at `PolyDrugAI/android/app/google-services.json`.
2. Build & run unit tests:
   ```powershell
   $env:JAVA_HOME = "C:\Program Files\Java\jdk-17"
   $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
   cd "d:\New Folder\PolyDrugAI\android"
   gradle testDebugUnitTest assembleDebug --no-daemon
   ```
3. For Android Emulator, keep API Base URL as `http://10.0.2.2:5000`; for a physical device on LAN, update the Flask API URL in the Android History/Reports/Profile tab.
