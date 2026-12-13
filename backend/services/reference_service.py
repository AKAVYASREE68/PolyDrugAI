"""Read-only reference catalog extracted from original standardized_df.pkl."""

from __future__ import annotations
from pathlib import Path
from typing import Any

import pandas as pd

from backend.config.settings import DATASET_PATH, REQUIRED_FORMULATION_FIELDS

PRESET_IDS = {
    "Slow": 264,
    "Medium": 107,
    "Fast": 142,
}


class ReferenceService:
    """Provides verified drugs, polymers, bounds, and presets from standardized_df.pkl."""

    def __init__(self, dataset_path: Path = DATASET_PATH) -> None:
        if not dataset_path.exists():
            raise FileNotFoundError(f"Missing original dataset: {dataset_path}")
        self._df = pd.read_pickle(dataset_path)
        self._gt1 = self._df[self._df["Time"] > 1.0].copy()
        self._by_form = self._df.groupby("Formulation_Index").first()
        self._bounds = self._compute_bounds()
        self._summary_cache = self._build_summary()
        self._drugs_cache = self._build_drugs(limit=100)
        self._polymers_cache = self._build_polymers(limit=100)
        self._presets_cache = self._build_presets()

    def _compute_bounds(self) -> dict[str, dict[str, float]]:
        bounds: dict[str, dict[str, float]] = {}
        for field in REQUIRED_FORMULATION_FIELDS:
            series = self._by_form[field].astype(float)
            bounds[field] = {
                "min": float(series.min()),
                "median": float(series.median()),
                "max": float(series.max()),
            }
        bounds["Time"] = {
            "min": float(self._gt1["Time"].min()),
            "median": float(self._gt1["Time"].median()),
            "max": float(self._gt1["Time"].max()),
        }
        return bounds

    def get_bounds(self) -> dict[str, dict[str, float]]:
        """Return observed min/median/max bounds from standardized_df.pkl."""
        return self._bounds

    def _build_summary(self) -> dict[str, Any]:
        """Compute dataset statistics and domain metadata."""
        drug_cols = ["Drug_MW", "Drug_TPSA", "Number_of_Heteroatoms", "Drug_LogP"]
        return {
            "source_file": "outputs_v2_concise/data/standardized_df.pkl",
            "total_rows": int(len(self._df)),
            "ablation_c_rows_gt_1d": int(len(self._gt1)),
            "unique_formulations": int(self._df["Formulation_Index"].nunique()),
            "unique_drugs": int(self._df[drug_cols].drop_duplicates().shape[0]),
            "time_range_days": {
                "min_all": float(self._df["Time"].min()),
                "min_ablation_c": float(self._gt1["Time"].min()),
                "max": float(self._df["Time"].max()),
            },
            "la_ga_distribution": {
                str(k): int(v) for k, v in self._by_form["LA_GA"].value_counts().items()
            },
            "domain": "PLGA microparticles (in vitro cumulative release fraction, Time > 1.0 day)",
        }

    def get_summary(self) -> dict[str, Any]:
        """Return cached dataset statistics and domain metadata."""
        return self._summary_cache

    def _build_drugs(self, limit: int = 100) -> list[dict[str, Any]]:
        """Build unique drug descriptor signatures observed in standardized_df.pkl."""
        drug_cols = ["Drug_MW", "Drug_TPSA", "Number_of_Heteroatoms", "Drug_LogP"]
        grouped = (
            self._df.groupby(drug_cols)
            .agg(
                formulation_count=("Formulation_Index", "nunique"),
                measurement_count=("Release", "count"),
                sample_formulation_index=("Formulation_Index", "first"),
            )
            .reset_index()
            .sort_values("formulation_count", ascending=False)
            .head(limit)
        )
        items: list[dict[str, Any]] = []
        for _idx, row in grouped.iterrows():
            items.append(
                {
                    "id": f"ref-drug-{int(row['sample_formulation_index'])}",
                    "label": f"Reference Compound #{len(items) + 1} (MW {row['Drug_MW']:.2f})",
                    "Drug_MW": float(row["Drug_MW"]),
                    "Drug_TPSA": float(row["Drug_TPSA"]),
                    "Number_of_Heteroatoms": int(row["Number_of_Heteroatoms"]),
                    "Drug_LogP": float(row["Drug_LogP"]),
                    "formulation_count": int(row["formulation_count"]),
                    "measurement_count": int(row["measurement_count"]),
                    "sample_formulation_index": int(row["sample_formulation_index"]),
                }
            )
        return items

    def list_drugs(self, limit: int = 100) -> list[dict[str, Any]]:
        """Return unique drug descriptor signatures observed in standardized_df.pkl."""
        return self._drugs_cache[:limit]

    @staticmethod
    def format_plga_ratio_label(la_ga: float) -> str:
        """Convert LA:GA mass/molar ratio (e.g. 1.0 -> 50:50, 3.0 -> 75:25, 5.67 -> 85:15)."""
        if la_ga <= 0:
            return f"LA/GA={la_ga:.2f}"
        la_pct = int(round(100.0 * la_ga / (1.0 + la_ga)))
        ga_pct = max(0, 100 - la_pct)
        if ga_pct > 0 and abs(la_ga - (la_pct / ga_pct)) < 0.08:
            return f"{la_pct}:{ga_pct}"
        return f"LA/GA={la_ga:.2f}"

    def _build_polymers(self, limit: int = 100) -> list[dict[str, Any]]:
        """Build unique PLGA polymer grades (LA_GA + Polymer_MW) observed in standardized_df.pkl."""
        grouped = (
            self._by_form.groupby(["LA_GA", "Polymer_MW"])
            .agg(
                formulation_count=("Particle_Size", "count"),
                median_particle_size=("Particle_Size", "median"),
                median_surfactant_percent=("Surfactant_Percent", "median"),
            )
            .reset_index()
            .sort_values("formulation_count", ascending=False)
            .head(limit)
        )
        items: list[dict[str, Any]] = []
        for idx, row in grouped.iterrows():
            la_ga = float(row["LA_GA"])
            ratio_label = self.format_plga_ratio_label(la_ga)
            items.append(
                {
                    "id": f"ref-poly-{idx + 1}",
                    "label": f"PLGA ({ratio_label}, {row['Polymer_MW']:.1f} kDa)",
                    "Polymer_MW": float(row["Polymer_MW"]),
                    "LA_GA": la_ga,
                    "ratio_label": ratio_label,
                    "formulation_count": int(row["formulation_count"]),
                    "median_particle_size": float(row["median_particle_size"]),
                    "median_surfactant_percent": float(row["median_surfactant_percent"]),
                }
            )
        return items

    def list_polymers(self, limit: int = 100) -> list[dict[str, Any]]:
        """Return unique PLGA polymer grades (LA_GA + Polymer_MW) observed in standardized_df.pkl."""
        return self._polymers_cache[:limit]

    def get_formulation(self, formulation_id: int) -> dict[str, Any]:
        """Return descriptor payload and experimental release curve for a formulation index."""
        sub = self._df[self._df["Formulation_Index"] == formulation_id].sort_values("Time")
        if sub.empty:
            raise KeyError(f"Formulation_Index {formulation_id} not found in standardized_df.pkl")
        first = sub.iloc[0]
        descriptors = {field: float(first[field]) for field in REQUIRED_FORMULATION_FIELDS}
        descriptors["Formulation_Index"] = int(formulation_id)

        gt1 = sub[sub["Time"] > 1.0]
        return {
            "formulation_index": int(formulation_id),
            "descriptors": descriptors,
            "experimental_points_gt1d": [
                {"time_days": float(r["Time"]), "release_fraction": float(r["Release"])}
                for _, r in gt1.iterrows()
            ],
            "experimental_points_all": [
                {"time_days": float(r["Time"]), "release_fraction": float(r["Release"])}
                for _, r in sub.iterrows()
            ],
            "kp_converged": bool(first["KP_converged"]),
            "weibull_converged": bool(first["Weibull_converged"]),
        }

    def _build_presets(self) -> list[dict[str, Any]]:
        """Build verified Slow, Medium, and Fast release presets from standardized_df.pkl."""
        presets: list[dict[str, Any]] = []
        descriptions = {
            "Slow": "Sustained multi-month PLGA 75:25 formulation (Formulation #264, 108 kDa, KP_k=0.129).",
            "Medium": "Moderate-release PLGA 50:50 formulation (Formulation #107, 6.6 kDa, KP_k=0.397).",
            "Fast": "Rapid-release PLGA 50:50 formulation (Formulation #142, 46 kDa, KP_k=1.186).",
        }
        for name, fid in PRESET_IDS.items():
            details = self.get_formulation(fid)
            presets.append(
                {
                    "preset_name": name,
                    "description": descriptions[name],
                    "formulation_index": fid,
                    "formulation": details["descriptors"],
                    "suggested_time_points": [
                        round(p["time_days"], 2) if round(p["time_days"], 2) > 1.0 else float(p["time_days"])
                        for p in details["experimental_points_gt1d"][:15]
                    ],
                    "experimental_points_gt1d": details["experimental_points_gt1d"],
                }
            )
        return presets

    def get_presets(self) -> list[dict[str, Any]]:
        """Return verified Slow, Medium, and Fast release presets from standardized_df.pkl."""
        return self._presets_cache

    def is_known_preset_formulation(self, formulation: dict[str, float], tol: float = 1e-3) -> bool:
        """Check whether supplied formulation matches one of the verified sample presets."""
        for preset in self._presets_cache:
            ref = preset["formulation"]
            if all(abs(float(formulation.get(f, 0.0)) - float(ref[f])) <= tol for f in REQUIRED_FORMULATION_FIELDS):
                return True
        return False
