"""Configuration paths, ML domain constants, and cloud storage settings for PolyDrug AI."""

from pathlib import Path
import os

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent


def _load_dotenv(env_path: Path) -> None:
    """Load key=value pairs from backend/.env if present without overriding existing env vars."""
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_dotenv(BACKEND_DIR / ".env")

ORIGINAL_SOURCE_DIR = Path(
    os.getenv("POLYDRUG_ORIGINAL_SOURCE_DIR", str(PROJECT_ROOT / "original_source"))
)
OUTPUTS_DIR = ORIGINAL_SOURCE_DIR / "outputs_v2_concise"

SAVED_MODELS_DIR = OUTPUTS_DIR / "ablation_C" / "saved_models"
SELECTED_FEATURES_PATH = OUTPUTS_DIR / "ablation_C" / "analysis" / "selected_features.json"
DATASET_PATH = OUTPUTS_DIR / "data" / "standardized_df.pkl"

DEFAULT_MODEL_NAME = "LightGBM"
MIN_TIME_DAYS = 1.0  # Ablation C strictly models Time > 1.0 day
SPLINE_LOWER_BOUND = 1.0
SPLINE_UPPER_BOUND = 75.0
MAX_TIME_POINTS = 200

# Calibrated defaults matching NeuralNetwork StandardScaler training stats
DEFAULT_FORMULATION_INDEX = 179.0
DEFAULT_T_FIRST = 0.408876
DEFAULT_T_MAX = 0.48

API_HOST = os.getenv("POLYDRUG_API_HOST", "0.0.0.0")
API_PORT = int(os.getenv("POLYDRUG_API_PORT", os.getenv("PORT", "5000")))

# Comma-separated allowed CORS origins for production (e.g. https://polydrugai.netlify.app)
# Trailing slashes are stripped because browsers send Origin headers without a trailing slash.
_raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
ALLOWED_ORIGINS: str | list[str] = (
    "*"
    if _raw_origins == "*"
    else [o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip().rstrip("/")]
)

# Firebase & Supabase Storage configuration (credentials come strictly from environment)
FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "polydrugai")
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oiswayqphopjvybxfhry.supabase.co").rstrip("/")
SUPABASE_SECRET_KEY = os.getenv("SUPABASE_SECRET_KEY", "")
SUPABASE_BUCKET = os.getenv("SUPABASE_BUCKET", "polydrug-reports")
SUPABASE_TIMEOUT_SECONDS = float(os.getenv("SUPABASE_TIMEOUT_SECONDS", "15"))

MAX_REPORT_FILE_BYTES = 15 * 1024 * 1024  # 15 MB
ALLOWED_REPORT_MIME_TYPE = "application/pdf"

REQUIRED_FORMULATION_FIELDS = [
    "Drug_MW",
    "Drug_TPSA",
    "Number_of_Heteroatoms",
    "Drug_LogP",
    "Polymer_MW",
    "LA_GA",
    "Initial_Drug_to_Polymer_Ratio",
    "Particle_Size",
    "Drug_Loading_Capacity",
    "Drug_Encapsulation_Efficiency",
    "Surfactant_Percent",
    "KP_k",
    "KP_n",
    "KP_r2",
    "KP_k_se",
    "KP_n_se",
    "Weibull_alpha",
    "Weibull_beta",
    "Weibull_r2",
    "Weibull_alpha_se",
    "Weibull_beta_se",
]
