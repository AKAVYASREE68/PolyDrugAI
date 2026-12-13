# PolyDrug AI — API Reference

**Production Base URL:** `https://polydrug-ai-backend.onrender.com`
**Local Dev URL:** `http://127.0.0.1:5000`

---

## Global Headers, Limits & Errors

- **Payload Limits:** `MAX_CONTENT_LENGTH = 16 MB`; `POST /api/predict` & `POST /api/compare` JSON max = `1 MB`. Exceeding returns HTTP `413` (`{"error": "payload_too_large", ...}`).
- **Rate Limits (per client IP, 60s window):** Read (`120/min`), Predict/Compare (`30/min`), Reports/Admin (`20/min`). Exceeding returns HTTP `429` with `Retry-After`, `X-RateLimit-Limit`, and `X-RateLimit-Remaining` headers (`OPTIONS` preflight exempt).
- **CORS Allowed Headers:** `Content-Type`, `Authorization`, `X-Guest-Token`.

---

## 1. Public & Scientific Endpoints

### `GET /api/health`
Returns readiness and loaded model count (`models_loaded: 7`, `default_model: "LightGBM"`).

### `GET /api/models`
Returns all 7 preserved models, algorithm strings, `MODEL_CARD.md` hold-out `test_mae` / `test_rmse`, and `Pharmaceutical-ML-lab` attribution (`Cache-Control: public, max-age=300`).

### `GET /api/reference/datasets`
Returns dataset stats (`5265` rows, `4410` at `Time > 1.0d`, `347` formulations, `94` drug tuples), observed feature min/median/max bounds, `Slow`/`Medium`/`Fast` presets, `drugs`, and `polymers` (with corrected `50:50`, `75:25`, `85:15` labels; `Cache-Control: public, max-age=300`).

### `GET /api/reference/formulations/<int:formulation_id>`
Returns the 21 formulation descriptors and measured experimental release curve (`experimental_points_gt1d`, `experimental_points_all`). Returns `404` if missing.

---

## 2. Access Tier & Quota Endpoint

### `GET /api/access/quota`
- **Auth:** Optional `Authorization: Bearer <Firebase ID Token>` or `X-Guest-Token`. Invalid Bearer token returns `401`.
- **Response (`200`):**
  ```json
  {
    "tier": "guest | free | pro | admin",
    "daily_prediction_limit": 2,
    "daily_predictions_used": 0,
    "daily_predictions_remaining": 2,
    "daily_pdf_upload_limit": 0,
    "daily_pdf_uploads_remaining": 0,
    "max_saved_predictions": 0,
    "allowed_models": ["LightGBM"],
    "presets_only": true,
    "can_compare": false,
    "can_save_cloud": false,
    "can_export_pdf": false,
    "guest_token": "<signed-token-for-guests>",
    "proposed_pro_limits": {
      "daily_prediction_limit": 500,
      "daily_pdf_upload_limit": 100,
      "max_saved_predictions": 500,
      "billing_enabled": false
    }
  }
  ```

---

## 3. Prediction & Comparison Endpoints

### `POST /api/predict`
- **Auth:** `Authorization: Bearer <idToken>` (all 7 models + custom descriptors) OR Guest (`X-Guest-Token` / IP quota: `2/day`, `LightGBM` only, predefined sample presets only).
- **Request Body:**
  ```json
  {
    "model_name": "LightGBM",
    "additional_models": ["RandomForest", "CatBoost"],
    "formulation": { "Drug_MW": 314.47, "...": "..." },
    "time_points": [2.0, 7.0, 14.0, 28.0]
  }
  ```
- **Validation:** Rejects non-string `model_name`, `Time <= 1.0` day, `NaN`/`Inf`/booleans, invalid bounds (`KP_n <= 0`, `Weibull_beta <= 0`, `KP_r2 > 1`, `Surfactant_Percent > 100`) with HTTP `400`. Unknown model returns `404`.
- **Response (`200`):** Includes `model_info`, `domain_applicability`, sorted `predictions` (`time_days`, `release_fraction_raw`, `release_fraction_clipped`, `release_percent`), `overlay_models`, combined `warnings[]` covering primary + overlays, and `access` remaining quota.

### `POST /api/compare`
- **Auth:** Requires Free Researcher / Pro / Admin (`403 tier_restricted` for Guests). Compares `1..10` formulations across shared `time_points > 1.0`.

---

## 4. Protected Admin & Report Storage Endpoints (`Authorization: Bearer <idToken>`)

| Endpoint | Method | Access | Behavior |
|---|---|---|---|
| `/api/admin/status` | `GET` | Admin (`403` for researcher, `401` unauth) | Confirms JWT/Firestore admin status (`authorized`, `role`, `role_source`) |
| `/api/reports/storage-status` | `GET` | Authenticated user | Returns Supabase bucket metadata (`public: false`, `15728640`, `application/pdf`) |
| `/api/reports` | `GET` | Owner or Admin (`?ownerUid=` `403` for non-admin) | Lists objects strictly under `{uid}/` |
| `/api/reports/upload` | `POST` | Owner or Admin | Multipart `file` + `reportId` + `predictionId`; streams `64 KB` chunks, validates `.pdf`, `application/pdf`, `%PDF-`, `<= 15 MB`, consumes daily PDF quota, stores `{uid}/{reportId}.pdf` |
| `/api/reports/<report_id>/download` | `GET` | Owner or Admin | Streams PDF (`stream=True`) with `Cache-Control: private, no-store` |
| `/api/reports/<report_id>/signed-url` | `GET` | Owner or Admin | Returns 30–300s Supabase signed URL |
| `/api/reports/<report_id>` | `DELETE` | Owner or Admin | Deletes `{uid}/{reportId}.pdf` from private Supabase bucket |
