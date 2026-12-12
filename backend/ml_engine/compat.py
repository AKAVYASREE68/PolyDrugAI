"""Compatibility shim for unpickling LogisticRegression_TTR_model.pkl cleanly."""

import sys
import types
import numpy as np


def logit(y, eps: float = 1e-6):
    """Map release fraction in (0, 1) to logit space."""
    y_clip = np.clip(y, eps, 1.0 - eps)
    return np.log(y_clip / (1.0 - y_clip))


def inv_logit(z):
    """Inverse logit mapping real numbers to (0, 1)."""
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500.0, 500.0)))


def register_pipeline_shim() -> None:
    """Register in-memory pipeline.core.models module if absent."""
    if "pipeline.core.models" in sys.modules:
        return
    pipeline_mod = types.ModuleType("pipeline")
    core_mod = types.ModuleType("pipeline.core")
    models_mod = types.ModuleType("pipeline.core.models")
    models_mod.logit = logit
    models_mod.inv_logit = inv_logit
    pipeline_mod.core = core_mod
    core_mod.models = models_mod
    sys.modules["pipeline"] = pipeline_mod
    sys.modules["pipeline.core"] = core_mod
    sys.modules["pipeline.core.models"] = models_mod
