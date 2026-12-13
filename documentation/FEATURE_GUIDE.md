# PolyDrug AI — Feature Guide

---

## 1. Access Tiers & Authentication
- **Guest Explorer (No Account):** Immediate exploration of verified PLGA presets (`Slow #264`, `Medium #107`, `Fast #142`), `LightGBM` default predictions (`2 runs/day` enforced server-side via signed `guest_token` + IP quota), interactive `ReleaseCurveStudio`, and basic scientific notices.
- **Free Researcher (Email/Password + Google Sign-In):** Unlocks all 7 ML models, multi-model overlay comparisons, all 21 formulation & kinetic descriptors, custom drug/polymer catalogs, up to 10 saved Firestore prediction runs, CSV export, and private Supabase PDF report archiving (`5 uploads/day`).
- **Research Pro (Pre-configured Entitlements):** Configurable higher quotas (`500` runs/day, `500` saved runs, `100` PDF uploads/day) via trusted custom claims / Firestore `tier: "pro"` (billing disabled).
- **Administrator (`/admin`):** Role-verified model registry inspection, registered user table, safe role promotion/demotion (self-demotion disabled), and backend `/api/admin/status` RBAC verification.

## 2. Scientific Visualization & UI System
- **Themes:** Persistent Dark (obsidian/midnight navy + emerald/teal lighting + cyan/violet accents), Light, and System themes across Web and Native Android without initial theme flash.
- **Landing Stage:** Interactive `MolecularHeroCanvas`, `FormulationPropertyRadar` (normalized against `standardized_df.pkl` bounds), live `LA:GA` stoichiometry telemetry (`50:50`, `75:25`, `85:15`), `FormulationCarousel`, and `ModelIntelligencePanel`.
- **5-Step Guided Prediction Wizard (Web) & Step-Grouped Composer (Android):** Validates finite numeric bounds, `Time > 1.0 day` cutoff, and PLGA applicability warnings before inference.
- **ReleaseCurveStudio & Android `ReleaseCurveCanvas`:** Ascending time sorting, **Raw Output** vs **Clipped [0–1]** vs **Percent (%)** toggle, experimental reference overlay (`standardized_df.pkl`), and interactive point inspection.
- **PDF & CSV Research Reports:** Client-side A4 vector-plot PDF generation, streaming chunked upload to private Supabase bucket `{uid}/{reportId}.pdf`, atomic Firestore rollback on sync error, streaming download, and native Android `FileProvider` Open / Share flows.
