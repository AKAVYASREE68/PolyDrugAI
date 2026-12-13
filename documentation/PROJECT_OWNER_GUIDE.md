# PolyDrug AI — Project Owner Guide

**Product:** PolyDrug AI — Intelligent Polymer–Drug Conjugate Analytics and Controlled Drug Release Prediction System
**Live Frontend:** `https://polydrugai.netlify.app/`
**Live ML API:** `https://polydrug-ai-backend.onrender.com`

---

## 1. Product Vision & Target Users

PolyDrug AI bridges academic pharmaceutical ML research and practical formulation exploration without fabricating scientific capability or hiding model boundaries.

- **Students & Educators:** Explore PLGA (50:50 to 85:15) drug-release kinetics using verified sample presets in Guest Explorer mode without creating accounts.
- **Pharmaceutical Researchers & Formulation Scientists:** Customize all 21 formulation & pre-fitted PK descriptors, compare predictions across 7 preserved ML models, compare against experimental reference curves (`standardized_df.pkl`), and archive PDF/CSV reports.
- **System Administrators:** Monitor loaded ML models, oversee registered researchers, and audit per-user storage access.

---

## 2. Access Tiers, Quotas & Entitlements

| Tier | Identity Mechanism | Daily Prediction Quota | Allowed Models | Formulations & Cloud Persistence |
|---|---|---|---|---|
| **Guest Explorer** | Signed HMAC `guest_token` + IP quota | **2 / day** (server-enforced) | `LightGBM` only | Predefined presets (`Slow`, `Medium`, `Fast`) only; zero cloud history, zero PDF export |
| **Free Researcher** | Firebase Email/Password or Google Sign-In (`role: researcher`, `tier: free`) | **50 / day** (configurable) | **All 7 ML models** + overlays | Custom descriptors, preset comparison, **up to 10 saved cloud predictions**, **5 PDF uploads/day** |
| **Research Pro (Ready)** | Trusted Firebase custom claim (`tier: pro`) or Firestore profile (`tier: pro`) | **500 / day** (configurable) | **All 7 ML models** + overlays | Up to **500 saved predictions**, **100 PDF uploads/day**. *No billing/payment gateway is active yet.* |
| **Administrator** | Verified custom claim or Firestore `users/{uid}.role == 'admin'` | Pro quotas | All 7 models | User role management (`/admin`) and authorized cross-user report oversight |

---

## 3. Data Ownership & Security Responsibilities

1. **Ownership Isolation:** Every researcher's predictions (`predictions`), saved formulations (`formulations`), and report metadata (`reports`) are strictly bound by `ownerUid` in Firestore rules and immutable once created.
2. **Private PDF Storage:** Reports live in a private Supabase Storage bucket (`polydrug-reports`) under `{uid}/{reportId}.pdf`. Flask acts as the security gateway verifying Firebase ID tokens; browsers and Android never hold `SUPABASE_SECRET_KEY`.
3. **Public Client Config vs. Server Secrets:** Firebase Web config (`VITE_FIREBASE_*`) and `VITE_API_BASE_URL` are public frontend identifiers safe for browser bundles. Keep `SUPABASE_SECRET_KEY`, `POLYDRUG_GUEST_SECRET`, signing keystores, and `backend/.env` strictly server-side and out of Git.
4. **Upstream Licensing Responsibility:** Upstream repository `Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI` carries **no `LICENSE` file**. Retain all author attribution and seek formal author permission before commercial redistribution of the original `.pkl` models or `standardized_df.pkl`.

---

## 4. Hosting, Operating Costs & Monitoring

- **Netlify (Free Starter Tier):** Serves static Vite SPA from `web/dist`. Monitor build minutes and confirm `VITE_*` env vars remain populated whenever rotating Firebase apps.
- **Render (`plan: free`):** Runs single-worker Gunicorn (`--workers 1 --threads 4`).
  - Idle ML footprint is ~`208 MB` RAM inside Render's `512 MB` ceiling.
  - Free-tier instances sleep after ~15 min inactivity (`30–60s` cold start). Rate limits and guest/free daily quotas reset on container restarts in process-local memory unless backed by Redis in future scaling.
- **Firebase Spark / Blaze:** Authentication + Firestore storage for lightweight JSON metadata (`< 15 KB` per prediction run).
- **Supabase Free Tier:** Private storage (`polydrug-reports`) capped at `15 MB` per PDF (`application/pdf`).

---

## 5. Release Management & Product Roadmap

- **Current Release Gate:** Deploy hardened `firebase/firestore.rules`, push backend `Sprint 1–2` updates to Render, set all 7 `VITE_FIREBASE_*` keys on Netlify, register Android SHA-1 + Web Client ID in Firebase Console for native Google Sign-In.
- **Future Roadmap:** External Redis store for multi-worker quota/rate-limit persistence, subscription billing integration for `Research Pro`, interactive in-app experimental dataset plotting for custom CSV uploads, and clinical/IVIVC validation partnerships if approved experimental cohorts are curated.
