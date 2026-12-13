# PolyDrug AI — Security Guide

---

## 1. Authentication & Standardized RBAC

- **Web & Android Identity:** Both platforms share Firebase project `polydrugai` (Email/Password + Google Auth). Firebase Web configuration (`VITE_FIREBASE_*`) is public client configuration; admin credentials and `SUPABASE_SECRET_KEY` never ship to browsers or Android APKs.
- **Backend Token Verification (`firebase_auth_service.py`):**
  - Requires non-empty `FIREBASE_PROJECT_ID` at startup (prevents empty-audience token acceptance).
  - Verifies RS256 signature, issuer, audience, and expiry via Google public x509 certificates.
  - Resolves admin & tier (`free`/`pro`) consistently from trusted Firebase Auth custom claims OR Bearer-authenticated Firestore `users/{uid}` lookup (cached 60s, failing closed to `researcher` / `free` on errors).
- **Frontend Route & Role Guards (`web/src/App.jsx`):**
  - Production `WorkspaceRoute` fails closed to `/login` when `!isFirebaseConfigured`.
  - `AdminRoute` enforces explicit `403` guard on `/admin`, `AppLayout` hides Admin navigation for non-admins, and `AdminDashboardPage` disables self-demotion.

---

## 2. Firestore Ownership Isolation (`firebase/firestore.rules`)

- `isOwnerUidImmutable()` enforces `request.resource.data.ownerUid == resource.data.ownerUid` on every `update` in `drugs`, `polymers`, `formulations`, `predictions`, and `reports`, preventing cross-user data injection.
- `users/{uid}` prevents self-escalation on create (`role == 'researcher'`) and locks `role`/`uid` on owner update.
- `reports/{reportId}` binds `storagePath` strictly to `ownerUid + '/' + reportId + '.pdf'`, validates `reportId` characters, MIME type, and `1..15728640` byte size on both `create` and `update`.

---

## 3. Private Storage, Resource Protection & Android Hardening

- **Backend Payload & Stream Guards:** `MAX_CONTENT_LENGTH = 16 MB`, `1 MB` JSON limit on `/api/predict` & `/api/compare`, `validate_pdf_stream()` reads `64 KB` chunks checking `.pdf`, `application/pdf`, and `%PDF-` header on chunk 1 and aborts immediately above `15 MB` (`413`). Downloads stream via `stream=True` with `Cache-Control: private, no-store`.
- **Rate Limiting & Quotas:** `SlidingWindowRateLimiter` protects read (`120/min`), predict (`30/min`), and report/admin (`20/min`) scopes per IP (`429` + `Retry-After`). `QuotaService` enforces Guest Explorer `2/day` server-side across both HMAC-signed `guest_token` and client IP keys.
- **Android Hardening:** `android:allowBackup="false"` prevents cloud/ADB leaks of cached PDFs; `network_security_config.xml` restricts cleartext HTTP strictly to local loopback/emulator hosts (`10.0.2.2`, `127.0.0.1`, `localhost`); `HttpLoggingInterceptor` runs only in `BuildConfig.DEBUG`; downloaded PDFs share strictly via `FileProvider` grant permissions.

---

## 4. Known Limitations

- Process-local memory stores (`SlidingWindowRateLimiter`, `QuotaService`) assume single-worker Gunicorn (`--workers 1` in `render.yaml`) and reset on container restart.
- Stateless Firebase JWT verification (`verify_firebase_token`) accepts valid unexpired ID tokens up to 1 hour if a user session is revoked without Admin SDK `check_revoked=True`.
- Hardened [firestore.rules](file:///D:/New%20Folder/PolyDrugAI/firebase/firestore.rules) require manual `firebase deploy --only firestore:rules` approval before taking effect in live Firestore.
