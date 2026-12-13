# 04 — API Documentation, Database Schema & Security Architecture

## 1. Flask REST API Endpoints (`backend/api/`)

| Method & Path | Auth | Limits / Guards | Response Highlights |
|---|---|---|---|
| `GET /api/health` | Public | Read rate limit (`120/60s`) | Service status, `models_loaded: 7`, `default_model: "LightGBM"` |
| `GET /api/models` | Public | `Cache-Control: max-age=300` | All 7 Ablation C model specs, reported MAE/RMSE, upstream attribution |
| `GET /api/reference/datasets` | Public | `Cache-Control: max-age=300` | Dataset stats (`5265` rows, `347` formulations), bounds, Slow/Medium/Fast presets, `94` drugs, PLGA grades |
| `GET /api/reference/formulations/<id>` | Public | `404` on unknown ID | Descriptors and experimental points (`gt1d` + `all`) |
| `GET /api/access/quota` | Optional Bearer / Guest | `no-store` | Tier (`guest`/`free`/`pro`/`admin`), daily prediction/PDF limits, HMAC `guest_token` |
| `POST /api/predict` | Optional Bearer / Guest | `1 MB` JSON limit, `30/60s` rate limit, `Time > 1.0`, strict `NaN`/`Inf` rejection | `model_info`, `domain_applicability`, `predictions` (raw + clipped + %), `overlay_models`, `warnings` |
| `POST /api/compare` | Signed-in (`can_compare`) | `1..10` formulations, `1 MB` JSON limit, `30/60s` | Shared time grid comparisons + warnings |
| `GET /api/admin/status` | Admin Bearer | `401` / `403` fail-closed | Verified UID & admin access confirmation |
| `GET /api/reports/storage-status` | Bearer Token | `20/60s` rate limit | Boolean config diagnostics (`never logs secrets`) + Supabase bucket metadata |
| `POST /api/reports/upload` | Bearer Token | `16 MB` body / `15 MB` PDF stream, `%PDF-` header, `.pdf`, `application/pdf` | Uploads strictly to `{uid}/{report_id}.pdf` |
| `GET /api/reports`, `GET /api/reports/<id>/download`, `DELETE /api/reports/<id>` | Bearer Token | Owner UID isolation (`admin` override supported) | Lists, streams PDF download (`64 KB` chunks), or deletes private object |

---

## 2. Database & Private Storage Schema

### Cloud Firestore (`polydrugai`)
- **`users/{uid}`**: `uid`, `email`, `displayName`, `institution`, `role` (`researcher` locked on self-create; role escalation & self-demotion forbidden), `tier`, `createdAt`, `lastLoginAt`.
- **User-Owned Research Collections** (`drugs`, `polymers`, `formulations`, `predictions`, `reports`):
  - Every document requires `ownerUid == request.auth.uid` on create and `isOwnerUidImmutable()` on update (`firebase/firestore.rules`).
  - `reports/{reportId}` validates `reportId == docId`, `storagePath == "{uid}/{reportId}.pdf"`, `contentType == "application/pdf"`, `0 < fileSize <= 15728640`.

### Private Supabase Storage (`polydrug-reports`)
- Private bucket (`public = false`), server-side `SUPABASE_SECRET_KEY` read strictly from backend environment (`backend/.env` or Render env). Never exposed to React or Android clients.

---

## 3. Security Architecture Summary

1. **Authentication & RBAC:** Backend `FirebaseTokenVerifier` verifies Google RS256 OIDC JWT signatures against `FIREBASE_PROJECT_ID=polydrugai` (`startup fails closed if empty`), checking both custom claims and Bearer-authenticated Firestore `users/{uid}.role` for admin operations.
2. **Input & Resource Hardening:** Strict JSON `Content-Type` enforcement, custom `parse_constant` rejection of `NaN`/`Infinity`, bounded `64 KB` multipart PDF streaming (`413` abort before RAM exhaustion), and sliding-window per-IP rate limiting (`429` + `Retry-After`, `OPTIONS` preflight exempt).
3. **Repository & Credential Protection:** `backend/.env`, `web/.env*` (non-example), `google-services.json`, and keystores are excluded by `.gitignore`. `backend/.env.example` contains placeholder values only. CI workflow `security-checks` scans every push and PR.
