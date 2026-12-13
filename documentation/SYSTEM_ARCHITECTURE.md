# PolyDrug AI — System Architecture

---

## 1. High-Level Multi-Client Architecture

```text
+--------------------------+       +-------------------------------+
|  React 19 Web SPA (Vite) |       |  Native Android Kotlin App    |
|  Netlify (polydrugai)    |       |  Jetpack Compose + Material 3 |
+------------+-------------+       +---------------+---------------+
             |                                     |
             | HTTPS + Firebase Auth SDK           | HTTPS + Firebase Auth SDK
             v                                     v
      +---------------------------------------------------+
      |  Firebase Auth (Email/Password + Google)          |
      |  Cloud Firestore (users, predictions, drugs,      |
      |    polymers, formulations, reports metadata)      |
      +------------------------+--------------------------+
                               | Firebase ID Token (RS256 JWT)
             +-----------------+-----------------+
             | HTTPS REST + Bearer / X-Guest-Token
             v
+-------------------------------------------------------------+
|  Flask REST API (Render: polydrug-ai-backend.onrender.com)  |
|  - Security Guards: 16MB/1MB size caps, Sliding Rate Limit  |
|  - Access Tiering: Guest / Free / Pro / Admin QuotaService  |
|  - RBAC: JWT claims + Bearer Firestore users/{uid} lookup   |
|  - Scientific ML Engine: 212 features + 7 frozen .pkl models|
+-----------------------------+-------------------------------+
                              | Server-side Secret Key (HTTPS)
                              v
               +-----------------------------+
               | Supabase Storage (Private)  |
               | Bucket: polydrug-reports    |
               | Path: {uid}/{reportId}.pdf  |
               +-----------------------------+
```

---

## 2. Core Data Flows

1. **ML Prediction Flow:** Client sends `POST /api/predict` with optional `Authorization: Bearer <token>` or `X-Guest-Token`. `app.py` checks rate limit (`30/min`) and JSON size (`<= 1 MB`). `routes.py` validates inputs via `PredictionService` -> enforces tier/quota via `QuotaService` -> builds 212-feature DataFrame -> executes ML model(s) -> returns raw + clipped `[0, 1]` + `%` trajectories and scientific applicability warnings.
2. **Research Persistence Flow (Authenticated):** Clients save prediction summaries under `predictions/{docId}` (`ownerUid == request.auth.uid`). `firestore.rules` locks `ownerUid` immutably on update and guarantees cross-user isolation.
3. **Private PDF Report Lifecycle:**
   - Client renders A4 PDF (including vector release curve plot) and uploads via multipart `POST /api/reports/upload` with `Bearer <idToken>`.
   - Flask verifies Firebase ID token, streams multipart upload through `validate_pdf_stream()` (checking `.pdf`, `application/pdf`, `%PDF-`, and `<= 15 MB`), consumes daily PDF quota, and uploads to Supabase `{uid}/{reportId}.pdf`.
   - Client writes metadata to Firestore `reports/{reportId}`; on Firestore failure, client triggers compensating `DELETE /api/reports/{reportId}` rollback in Supabase.
   - Downloads stream directly from Supabase via Flask `download_pdf_stream()` (`stream=True`).

---

## 3. Production Security & Scalability Boundaries

- **Single-Worker Render Profile:** Gunicorn runs `--workers 1 --threads 4 --timeout 120` to keep 7 loaded ML models (~`208 MB` RSS) safely within Render's `512 MB` RAM limit.
- **Process-Local Quotas & Rate Limits:** Because Render free tier uses 1 worker, `SlidingWindowRateLimiter` and `QuotaService` operate thread-safely in memory. Scaling horizontally to multiple workers/containers later requires swapping these stores to Redis.
