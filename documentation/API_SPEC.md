# PolyDrug AI – Shared REST API Specification

Base URL (local development): `http://127.0.0.1:5000` (Android Emulator: `http://10.0.2.2:5000`)

---

## 1. ML Prediction & Reference Endpoints

### `GET /api/health`
Returns service readiness and loaded model count (`7/7`, default `LightGBM`).

### `GET /api/models`
Returns all 7 preserved Ablation C models, verified `MODEL_CARD.md` hold-out metrics, and upstream attribution.

### `GET /api/reference/datasets`
Returns summary statistics (`5,265` rows, `4,410` rows `> 1.0d`, `347` formulations, `94` unique drugs), observed min/median/max parameter bounds, Slow/Medium/Fast presets (`Formulation_Index` `264`, `107`, `142`), and reference drug/polymer catalogs extracted read-only from `standardized_df.pkl`.

### `GET /api/reference/formulations/<formulation_id>`
Returns descriptors and measured experimental release points (`Time > 1.0` day and full trajectory) for a `Formulation_Index` in `standardized_df.pkl` (`404` if absent).

### `POST /api/predict`
Validates formulation descriptors and `time_points` (`> 1.0` day), constructs the exact 212-feature matrix (`selected_features.json`), runs inference using the requested model (default `LightGBM`) and optional `additional_models`, and returns both raw and `[0, 1]`-clipped cumulative release values plus applicability warnings.

### `POST /api/compare`
Accepts `{ "model_name": "LightGBM", "time_points": [...], "formulations": [{ "label": "...", "formulation": {...} }] }` (1–10 entries) and returns aligned cumulative release profiles.

---

## 2. Protected PDF Report Storage Endpoints (Firebase Auth + Supabase Storage)

All `/api/reports*` endpoints **require** `Authorization: Bearer <firebase_id_token>`. The server cryptographically verifies the Firebase JWT against project `polydrugai` and derives `uid` exclusively from the verified token. Files are stored privately under `{uid}/{report_id}.pdf` inside bucket `polydrug-reports`.

### `GET /api/reports/storage-status`
Returns non-secret Supabase bucket configuration status (`configured`, `bucket`, `public`, `file_size_limit`, `allowed_mime_types`).

### `GET /api/reports`
Lists PDF reports stored under `{uid}/` in Supabase Storage. Optional `?ownerUid=<uid>` is permitted **only** for verified admin tokens (`403` otherwise).

### `POST /api/reports/upload`
- **Content-Type:** `multipart/form-data`
- **Fields:** `file` (PDF binary, `.pdf`, `application/pdf`, valid `%PDF-` header, `1 B – 15 MB`), optional `reportId` (`^[A-Za-z0-9_-]{4,64}$`), optional `predictionId`.
- **Responses:**
  - `201 Created`:
    ```json
    {
      "reportId": "rep_1797065000000",
      "ownerUid": "firebase_uid",
      "fileName": "PolyDrugAI_LightGBM_rep_1797065000000.pdf",
      "storagePath": "firebase_uid/rep_1797065000000.pdf",
      "contentType": "application/pdf",
      "fileSize": 24576,
      "bucket": "polydrug-reports",
      "predictionId": "pred_123"
    }
    ```
  - `400 validation_error`: Missing file, bad extension/MIME, missing `%PDF-` magic header, invalid/traversal `reportId`.
  - `401 unauthorized`: Missing or invalid Firebase ID token.
  - `403 forbidden`: Non-admin attempting cross-user `ownerUid`.
  - `413 validation_error`: File exceeds `15 MB`.
  - `502`/`504`: Supabase unavailable or timed out.
  - `503 storage_unconfigured`: `SUPABASE_SECRET_KEY` missing on backend.

### `GET /api/reports/<report_id>/download`
Streams raw `application/pdf` bytes for `{uid}/{report_id}.pdf` securely through Flask (`200 OK`, `401`, `403`, `404`).

### `GET /api/reports/<report_id>/signed-url?expiresIn=120`
Generates a short-lived signed download URL (`30–300` seconds) for `{uid}/{report_id}.pdf`.

### `DELETE /api/reports/<report_id>`
Deletes `{uid}/{report_id}.pdf` from private Supabase Storage (`200 OK`, `401`, `403`, `404`).
