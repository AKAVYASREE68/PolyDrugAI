# Target Architecture – PolyDrug AI

## 1. Proposed Directory Structure (Adjusted for Audit Findings)

```text
PolyDrugAI/
├── .venv/                         # Isolated Python 3.11.4 venv (sklearn==1.6.1 + GBDTs)
├── original_source/               # Untouched GitHub clone (commit e04529ed...)
│   ├── README.md
│   ├── MODEL_CARD.md
│   ├── requirements-streamlit.txt
│   └── outputs_v2_concise/
│       ├── data/standardized_df.pkl
│       └── ablation_C/
│           ├── analysis/selected_features.json
│           └── saved_models/*.pkl (7 models)
├── backend/                       # Phase 2: Python Flask ML API
│   ├── app.py                     # Flask entrypoint & CORS setup
│   ├── requirements.txt           # Pinned backend deps (scikit-learn==1.6.1, flask, etc.)
│   ├── api/                       # REST blueprints (/health, /models, /predict, /compare, /reference)
│   ├── services/                  # Validation, model registry, domain-bounds warning service
│   ├── ml_engine/                 # Feature builder (212 features) & pipeline.core.models shim
│   ├── models/                    # Pydantic/dataclass request & response schemas
│   └── config/                    # Paths pointing to original_source/ (read-only) & env settings
├── web/                           # Phase 3: React + Vite + Tailwind + Recharts + Firebase SDK
├── android/                       # Phase 4: Native Kotlin + Jetpack Compose + M3 + Retrofit + Firebase
├── firebase/                      # Firestore & Storage security rules, indexes, setup docs
├── documentation/                 # Phase 1 audit docs & Phase 2+ API/install/validation docs
└── tests/                         # Phase 2+ pytest unit, parity, and API contract tests
```

### Adjustment Notes vs. Initial Template
1. **No Duplication of `.pkl` Binaries:** Rather than moving or copying the 26+ MB of `.pkl` files into `trained_models/` or `datasets/` immediately, `backend/config/` will load them **read-only directly from `original_source/outputs_v2_concise/`** so the original files remain untouched and single-sourced. (Symlinks or explicit read-only paths prevent accidental drift.)
2. **`pipeline.core.models` Shim inside `backend/ml_engine/`:** Required to unpickle `LogisticRegression_TTR_model.pkl` cleanly without modifying the `.pkl` file.
3. **Node.js Prerequisite for `web/`:** `node` / `npm` is currently absent from the workstation PATH and must be installed prior to Phase 3 (`web/`).
4. **Android Toolchain Ready:** JDK 17/21/23 and Android SDK (`platforms/android-34` through `android-36.1`) are present locally for Phase 4 (`android/`).

---

## 2. Target System Data Flow

```text
+---------------------------+       +----------------------------------+
| React + Vite Web App      |       | Native Kotlin Android App        |
| (Tailwind, Recharts,      |       | (Jetpack Compose, M3,            |
|  Firebase Web SDK)        |       |  Retrofit, Firebase Android SDK) |
+-------------+-------------+       +----------------+-----------------+
              |                                      |
              | Auth / Firestore / Storage           | Auth / Firestore
              v                                      v
+----------------------------------------------------------------------+
| Firebase Cloud Platform (Client SDKs only; ZERO admin keys in apps)  |
|  - Firebase Authentication (Email/Password)                          |
|  - Cloud Firestore (users, drugs, polymers, formulations,            |
|    predictions, reports; role-based security rules)                  |
|  - Firebase Storage (PDF report artifacts)                           |
+----------------------------------------------------------------------+
              ^                                      ^
              | HTTPS/JSON                           | HTTPS/JSON
              +------------------+-------------------+
                                 |
                                 v
+----------------------------------------------------------------------+
| Python Flask Prediction API (backend/)                               |
|  - Input validation (types, physical bounds, Time > 1.0d check)      |
|  - 212-feature engineering (Time_bs_0..3, t_first, t_max, poly__)    |
|  - Inference via original 7 .pkl models (read-only from              |
|    original_source/) + raw/clipped release + applicability warnings  |
+----------------------------------------------------------------------+
```
