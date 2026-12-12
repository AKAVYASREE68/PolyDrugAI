# Streamlit Interface Analysis & React Feature Mapping

## 1. Inspection Finding: Missing `predict_app.py`

Direct inspection of `PolyDrugAI/original_source/` confirms:
- `requirements-streamlit.txt` contains 2 lines: `# For the prediction web app (predict_app.py)` and `streamlit>=1.28.0`.
- **`predict_app.py` is not included in the upstream GitHub repository.**
- `README.md` directs users to an external hosted Streamlit Cloud deployment (`https://plga-predictor-app-pjamn7v6ovgwomkb826azb.streamlit.app/`).

Consequently, local Streamlit execution is not possible from the cloned repository alone, and internal Streamlit `st.session_state` keys or exact widget layouts cannot be inspected from source code. Every capability listed below is strictly derived from `README.md` and `MODEL_CARD.md`.

---

## 2. Documented Upstream Streamlit Capabilities

From `README.md` and `MODEL_CARD.md`:
1. **Formulation Descriptor & PK Parameter Input:** Entry of drug properties (`MW`, `TPSA`, `Number_of_Heteroatoms`, `LogP`), polymer/particle properties (`Polymer_MW`, `LA_GA`, `Initial_Drug_to_Polymer_Ratio`, `Particle_Size`, `Drug_Loading_Capacity`, `Drug_Encapsulation_Efficiency`, `Surfactant_Percent`), and PK parameters (`KP_k`, `KP_n`, `KP_r2`, `Weibull_alpha`, `Weibull_beta`, `Weibull_r2`, plus SE descriptors).
2. **Time Point Selection:** Choosing prediction time points (`Time > 1.0` day).
3. **Release Presets:** **Slow**, **Medium**, and **Fast** formulation presets for comparing release profiles.
4. **Model Selection:** Defaulting to **LightGBM** (`MAE 0.129`), with access to the 7 Ablation C trained models documented in `MODEL_CARD.md`.
5. **Cumulative Release Curve Output:** Predicted cumulative release fraction (`0–1`) plotted over time and profile comparison.

---

## 3. Mapping to PolyDrug AI React Screens

| Documented Upstream Feature | PolyDrug AI React Screen(s) | Backend / Persistence Backing |
|---|---|---|
| Project overview & model card summary | **1. Landing Page** (`/`) & **4. Dashboard** (`/dashboard`) | `GET /api/models`, static `MODEL_CARD.md` benchmarks |
| Authentication & researcher identity *(New)* | **2. Login** (`/login`), **3. Registration** (`/register`), **13. User Profile** (`/profile`) | Firebase Auth + Firestore `users/{uid}` |
| Drug descriptor management *(Enhanced)* | **5. Drug Management** (`/drugs`) | Seeded reference drugs from `standardized_df.pkl` + Firestore `drugs` |
| Polymer/particle profile management *(Enhanced)* | **6. Polymer Management** (`/polymers`) | Reference PLGA specs from `standardized_df.pkl` + Firestore `polymers` |
| Formulation descriptor + PK inputs, time grid, Slow/Medium/Fast presets, model selector | **7. Formulation Prediction** (`/predict`) | `GET /api/reference/datasets`, `POST /api/predict` |
| Predicted cumulative release values & domain warnings | **8. Prediction Results** (`/results/:id`) | `POST /api/predict` + Firestore `predictions` |
| Cumulative release curve visualization | **9. Release Visualization** (`/visualize`) | Recharts interactive charts (`0–1` / `%` cumulative release) |
| Slow / Medium / Fast & multi-formulation comparison | **10. Formulation Comparison** (`/compare`) | `POST /api/compare` + Recharts multi-series overlay |
| Saved researcher runs *(New)* | **11. Prediction History** (`/history`) | Firestore `predictions` collection filtered by `ownerUid` |
| Exportable research reports *(New)* | **12. PDF Reports** (`/reports`) | Client-side PDF export + Firestore `reports` / Firebase Storage |
| Platform governance *(New)* | **14. Admin Dashboard** (`/admin`) | Role-gated (`role == "admin"`) Firestore + API health checks |

*Retention Policy:* `PolyDrugAI/original_source/` remains intact as the permanent reference baseline while `web/` is built and verified against the shared Flask API.
