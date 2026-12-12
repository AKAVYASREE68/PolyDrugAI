"""Reconstruct the exact 212 Ablation C features from formulation descriptors and time points."""

from __future__ import annotations
import json
from pathlib import Path
from typing import Iterable, Mapping

import numpy as np
import pandas as pd
from sklearn.preprocessing import SplineTransformer

from backend.config.settings import (
    DEFAULT_FORMULATION_INDEX,
    DEFAULT_T_FIRST,
    DEFAULT_T_MAX,
    REQUIRED_FORMULATION_FIELDS,
    SELECTED_FEATURES_PATH,
    SPLINE_LOWER_BOUND,
    SPLINE_UPPER_BOUND,
)


class AblationCFeatureBuilder:
    """Builds 212-column DataFrames aligned with selected_features_global."""

    def __init__(self, selected_features_path: Path = SELECTED_FEATURES_PATH) -> None:
        with open(selected_features_path, "r", encoding="utf-8") as handle:
            payload = json.load(handle)
        self.selected_features: list[str] = list(payload["selected_features_global"])
        self._spline = SplineTransformer(
            n_knots=2,
            degree=3,
            include_bias=True,
            extrapolation="constant",
        )
        self._spline.fit(np.array([[SPLINE_LOWER_BOUND], [SPLINE_UPPER_BOUND]], dtype=float))

    def build_matrix(
        self,
        formulation: Mapping[str, float],
        time_points: Iterable[float],
    ) -> pd.DataFrame:
        """Construct the 212-feature matrix for one formulation across multiple time points."""
        times = np.asarray(list(time_points), dtype=float)
        n_rows = len(times)
        if n_rows == 0:
            raise ValueError("time_points must contain at least one value.")

        base: dict[str, np.ndarray] = {}
        for field in REQUIRED_FORMULATION_FIELDS:
            base[field] = np.full(n_rows, float(formulation[field]), dtype=float)

        base["Time"] = times
        base["Formulation_Index"] = np.full(
            n_rows,
            float(formulation.get("Formulation_Index", DEFAULT_FORMULATION_INDEX)),
            dtype=float,
        )
        t_first = float(formulation.get("t_first", DEFAULT_T_FIRST))
        t_max = float(formulation.get("t_max", DEFAULT_T_MAX))
        base["t_first"] = np.full(n_rows, t_first, dtype=float)
        base["t_max"] = np.full(n_rows, t_max, dtype=float)
        base["Time_since_first_rel"] = np.clip(times - t_first, a_min=0.0, a_max=None)

        spline_cols = self._spline.transform(times.reshape(-1, 1))
        for idx in range(4):
            base[f"Time_bs_{idx}"] = spline_cols[:, idx]

        columns: dict[str, np.ndarray] = {}
        for feat in self.selected_features:
            if feat in base:
                columns[feat] = base[feat]
            elif feat.startswith("poly__"):
                expr = feat[len("poly__"):]
                if expr.endswith("^2"):
                    col_name = expr[:-2]
                    columns[feat] = base[col_name] ** 2
                else:
                    left, right = expr.split(" ")
                    columns[feat] = base[left] * base[right]
            else:
                raise KeyError(f"Unsupported feature in selected_features_global: {feat}")

        return pd.DataFrame(columns)[self.selected_features]
