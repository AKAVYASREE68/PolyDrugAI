# 01 — Project Overview, System Architecture, Tech Stack & Features

## 1. Final Project Overview

**PolyDrug AI** (*Intelligent Polymer–Drug Conjugate Analytics and Controlled Drug Release Prediction System*) transforms the academic PLGA microparticle machine-learning research codebase by **Pharmaceutical-ML-lab** into a multi-platform, production-hardened pharmaceutical formulation analytics suite.

Rather than replacing or retraining the scientific artifacts, PolyDrug AI preserves the exact 7 pretrained Ablation C models and 212-feature spline/interaction pipeline inside read-only `original_source/`, exposing unified prediction, formulation comparison, cloud history, and private PDF report workflows across **React Web** and **Native Kotlin Android**.

---

## 2. System Architecture

```text
+----------------------------------+       +------------------------------------+
|       React 19 + Vite Web        |       |  Native Kotlin + Jetpack Compose   |
|  Tailwind CSS · Recharts · PDF   |       |  Material 3 · Retrofit · FileProv  |
+-----------------+----------------+       +------------------+-----------------+
                  |                                           |
     HTTPS JSON + Firebase ID Token / X-Guest-Token           |
                  +---------------------+---------------------+
                                        |
                                        v
                        +-------------------------------+
                        |   Python Flask REST Backend   |
                        |  Gunicorn · CORS · RateLimit  |
                        +-------+---------------+-------+
                                |               |
        +-----------------------+               +-----------------------+
        |                                                               |
        v                                                               v
+-------------------------------+                       +-------------------------------+
|    Preserved ML Engine (RO)   |                       |    Cloud Auth & Storage       |
| - 212-feature Ablation C      |                       | - Firebase Auth ID Tokens     |
| - 7 Original .pkl Models      |                       | - Cloud Firestore User Data   |
| - standardized_df.pkl (347x)  |                       | - Private Supabase PDF Bucket |
+-------------------------------+                       +-------------------------------+
```

---

## 3. Technology Stack

| Layer | Technologies | Role |
|---|---|---|
| **Web Frontend** | React `19.1`, Vite `6.3`, Tailwind CSS `4.1`, Recharts `2.15`, jsPDF, Vitest | 14-route scientific workspace, Dark/Light/System theme, browser charts & PDF exports |
| **Mobile App** | Kotlin, Jetpack Compose, Material Design 3, Retrofit `2.11`, OkHttp `4.12`, Gradle `8.4`, JDK `17` | Pure native Android client (`com.polydrugai.app`), Credential Manager Google Auth, FileProvider PDF share |
| **ML Backend** | Python `3.11`, Flask `3.1`, Flask-CORS `6.0`, Gunicorn `23.0`, scikit-learn `1.6.1`, LightGBM, CatBoost, XGBoost | Shared inference, 212-feature matrix builder, quota enforcement, rate limiting, PDF proxy |
| **Auth & DB** | Firebase Authentication, Cloud Firestore | Email/Password + Google Sign-In, researcher/admin RBAC, per-user research records |
| **File Storage** | Supabase Storage (`polydrug-reports`) | Private (`public=false`) server-proxied PDF storage (`15 MB`, `application/pdf` only) |
| **CI/CD & QA** | GitHub Actions, Pytest, Vitest, Playwright, OpenPyXL | Multi-platform automated testing, Excel/JSON/MD workbook generation, CI Pre-releases |

---

## 4. Feature Documentation

### Web Workspace (`web/src/pages/`)
1. **Landing Page (`LandingPage.jsx`)**: Interactive `MolecularHeroCanvas`, PLGA domain highlights, 7-model intelligence overview, and Guest Explorer entry.
2. **Authentication (`LoginPage.jsx`, `RegisterPage.jsx`)**: Email/password, password reset, `Remember me` persistence toggle, and synchronous Google Sign-In popup + StrictMode-safe redirect fallback.
3. **Studio Dashboard (`DashboardPage.jsx`)**: Hero telemetry, quick actions, real formulation/prediction counters, and quota indicators.
4. **Guided Prediction Wizard (`PredictionPage.jsx`)**: 5-step input builder covering all 21 formulation descriptors (`Drug`, `Polymer`, `Formulation`, `Kinetics + Time > 1.0d`), PLGA stoichiometry badge (`50:50`–`85:15`), 7-model + overlay selection, presets (`Slow #264`, `Medium #107`, `Fast #142`), and strict zero-preserving finite validation.
5. **Results & Release Visualization (`ResultsPage.jsx`, `VisualizationPage.jsx`)**: Interactive time-sorted release curves (`Raw`, `Clipped [0, 1]`, `%`), overlay comparisons, experimental vs predicted overlays against dataset formulations, and scientific applicability warnings.
6. **Formulation Comparison (`ComparisonPage.jsx`)**: Multi-formulation curve benchmarking across Slow/Medium/Fast or custom presets.
7. **Drug & Polymer Catalogs (`DrugManagementPage.jsx`, `PolymerManagementPage.jsx`)**: Searchable read-only reference catalog from `standardized_df.pkl` (`94` drugs, observed PLGA grades) plus user-owned Firestore custom entries.
8. **History, Reports, Profile & Admin (`HistoryPage.jsx`, `ReportsPage.jsx`, `ProfilePage.jsx`, `AdminDashboardPage.jsx`)**: Cloud-synced history, client PDF generation + atomic Supabase upload/download/delete, theme selector, and fail-closed Admin status screen.

### Native Android Application (`android/`)
- Native Material 3 screens (`AuthScreens.kt`, `DashboardScreen.kt`, `PredictionScreen.kt`, `ResultsAndComparisonScreen.kt`, `CatalogAndHistoryScreen.kt`) sharing identical API contracts, Firestore ownership rules, and PLGA warnings.
