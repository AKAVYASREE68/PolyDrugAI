# Dataset Analysis (`standardized_df.pkl`)

Inspected directly from `PolyDrugAI/original_source/outputs_v2_concise/data/standardized_df.pkl` using `pandas==3.1.2`.

---

## 1. Structural Summary

- **Dimensions:** `5,265` rows × `33` columns (`1.08 MB` in memory).
- **Missing Cells:** `0` across all 33 columns.
- **Formulations:** `347` unique `Formulation_Index` values ranging from `1` to `451` (`104` IDs in `1..451` are absent, indicating prior filtering/curation).
- **Time Range:** `0.0` to `237.732284` days (`mean = 12.825`, `std = 17.194`, `median = 7.996`).
  - `Time == 0.0`: `345` rows
  - `0.0 < Time <= 1.0`: `510` rows
  - `Time > 1.0` (Ablation C domain): `4,410` rows (`83.76%` of dataset), covering all `347` formulations.
- **Unique Drug Signatures:** `94` unique `(Drug_MW, Drug_TPSA, Number_of_Heteroatoms, Drug_LogP)` combinations.

---

## 2. Column Schema & Observed Ranges

### Drug Descriptors
| Column | Dtype | Min | Median | Max | Notes |
|---|---|---:|---:|---:|---|
| `Drug_MW` | `float64` | 130.078 | 392.467 | 1488.807 | Molecular weight (g/mol) |
| `Drug_TPSA` | `float64` | 6.480 | 88.540 | 701.770 | Topological polar surface area (Å²) |
| `Number_of_Heteroatoms` | `int64` | 2 | 6 | 41 | Count |
| `Drug_LogP` | `float64` | -11.545 | 2.657 | 9.114 | Lipophilicity |

*Note:* `MODEL_CARD.md` mentions "melting temperature" under Drug inputs, but no melting temperature column exists in `standardized_df.pkl` or `selected_features.json`.

### Polymer & Particle Descriptors (Per Formulation, `N = 347`)
| Column | Dtype | Min | Median | Max | Unique Values |
|---|---|---:|---:|---:|---:|
| `Polymer_MW` | `float64` | 2.300 | 34.000 | 215.000 | 57 |
| `LA_GA` | `float64` | 1.000 | 1.000 | 5.670 | 5 (`1.0`: 251, `3.0`: 85, `1.86`: 6, `5.67`: 4, `1.13`: 1) |
| `Initial_Drug_to_Polymer_Ratio` | `float64` | 0.0005 | 0.200 | 1.720 | 91 |
| `Particle_Size` | `float64` | 0.586 | 35.000 | 382.800 | 285 |
| `Drug_Loading_Capacity` | `float64` | 0.000222 | 0.090 | 0.620 | 288 |
| `Drug_Encapsulation_Efficiency` | `float64` | 1.310 | 71.775 | 100.000 | 310 |
| `Surfactant_Percent` | `float64` | 0.000 | 0.000 | 30.000 | 16 |

### Target & Early Release Interpolation Columns
- `Release` (`float64`): `min = 0.0`, `median = 0.568966`, `max = 1.081614`. **`108` rows have `Release > 1.0`**.
- `release_0.25d_interp` / `release_0.25d_imputed`: `3,879 / 5,265` (`73.68%`) imputed.
- `release_0.5d_interp` / `release_0.5d_imputed`: `3,686 / 5,265` (`70.01%`) imputed.
- `release_1.0d_imputed`: `0 / 5,265` (`0.00%`) imputed.

### Pharmacokinetic (PK) Parameters (Per Formulation, `N = 347`)
- **Korsmeyer–Peppas (`KP_k`, `KP_n`, `KP_r2`, `KP_k_se`, `KP_n_se`):**
  - `KP_converged == True`: only `68 / 347` (`19.6%`); `KP_fit_failed == True`: `279 / 347` (`80.4%`).
  - `KP_r2` ranges from `0.5430` to `1.0000`.
- **Weibull (`Weibull_alpha`, `Weibull_beta`, `Weibull_r2`, `Weibull_alpha_se`, `Weibull_beta_se`):**
  - `Weibull_converged == True`: `133 / 347` (`38.3%`); `Weibull_fit_failed == True`: `214 / 347` (`61.7%`).
  - `Weibull_r2` is negative (`< 0`) for `6` formulations (minimum `-8.1034`).

---

## 3. Data Integrity & Provenance Observations

1. **Duplicate Records:**
   - `2` exact duplicate rows (`Formulation_Index=136, Time=2.348282` and `Formulation_Index=148, Time=0.289899`).
   - `5` duplicate `(Formulation_Index, Time)` pairs total, including `3` with conflicting `Release` measurements:
     - `Formulation_Index=52, Time=0.236842`: `Release` = `0.278226` vs `0.403226`
     - `Formulation_Index=305, Time=0.131857`: `Release` = `0.121606` vs `0.184106`
     - `Formulation_Index=394, Time=0.000000`: `Release` = `0.000000` vs `0.010000`
2. **Dataset Provenance:** `MODEL_CARD.md` describes `standardized_df.pkl` as a standardized dataset derived from the project's main augmented release data (published PLGA microparticle *in vitro* studies). No raw literature bibliography or DOI table is embedded in `standardized_df.pkl` itself.
3. **Train/Test Split Labels:** `standardized_df.pkl` does **not** include a `split` column indicating which `69` formulations belonged to the `20%` hold-out test set cited in `MODEL_CARD.md`.
