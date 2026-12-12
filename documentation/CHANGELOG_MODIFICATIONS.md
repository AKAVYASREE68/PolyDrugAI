# Changelog & Customizations – PolyDrug AI

## Upstream Preservation & Attribution
- **Original Repository:** `https://github.com/Pharmaceutical-ML-lab/Predictive-Modelling-of-Drug-Release-from-PLGA-Microparticles-Using-AI`
- **Preserved Commit:** `e04529edbf4b07b1780fc99185f696c25f215ff3`
- **Untouched Locations:** `PolyDrugAI/original_source/` and `original-repo/` remain completely unmodified.
- **License Note:** No `LICENSE` file is present in the upstream repository; all upstream README, Model Card, and author citations (`Pharmaceutical-ML-lab`, `hassanabsi`, Alabsi et al. *Next Research* 2026) are preserved across documentation, API metadata, UI, and exported PDF reports.

## Modules & Design System Added for PolyDrug AI
1. **`documentation/DESIGN_SYSTEM.md`:** Unified dark navy (`#050B18` / `#0B1528`), cyan (`#22D3EE`), electric blue (`#3B82F6`), and violet (`#8B5CF6`) tokens, typography, spacing, and reusable component specifications aligned to the approved PolyDrug AI visual design.
2. **`backend/` (Python 3.11 + Flask 3.1.3):** Added `ml_engine/compat.py`, `ml_engine/feature_builder.py`, `ml_engine/model_registry.py`, `services/reference_service.py`, `services/prediction_service.py`, and `api/routes.py` serving all 7 original `.pkl` models read-only.
3. **`firebase/`:** Added `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `firebase.json`, and setup guide enforcing researcher/admin RBAC without exposing admin credentials.
4. **`web/` (React 19 + Vite 6 + Tailwind v4 + Recharts + Firebase SDK + jsPDF):** Built reusable `PolyDrugUI.jsx` components (`PolyDrugLogo`, `GlassCard`, `GradientButton`, `StatCard`, `SegmentedTabs`, `AccordionSection`, `DomainAlert`, `MicroparticleVisual`) and styled all 14 interactive screens powered by real Flask ML API and Firebase data.
5. **`android/` (Native Kotlin + Jetpack Compose + Material 3 + Retrofit + Firebase Auth/Firestore):** Built reusable Compose components (`PolyDrugLogoMark`, `GlassCard`, `GradientButton`, `SegmentedTabBar`, `ExpandableSectionCard`, `DomainNoticeCard`, `ReleaseCurveCanvas`) and styled all native screens with bottom navigation (zero WebView/Capacitor/Cordova).
6. **`tests/` & `documentation/`:** Added parity, API validation, and Android unit tests alongside full audit, design system, installation, API, and validation docs.
