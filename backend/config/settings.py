"""Configuration paths, ML domain constants, and cloud storage settings for PolyDrug AI."""

from pathlib import Path
import os
import secrets

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent


def _parse_dotenv_file(env_path: Path) -> None:
    """Load key=value pairs from a .env file without overriding non-empty env vars."""
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8-sig").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[7:].strip()
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and ((value[0] == '"' and value[-1] == '"') or (value[0] == "'" and value[-1] == "'")):
            value = value[1:-1]
        if key and (key not in os.environ or not os.environ[key].strip()):
            os.environ[key] = value


def load_backend_env() -> Path | None:
    """Ensure backend/.env (preferred) and root .env fallback are loaded before reading settings."""
    loaded_from: Path | None = None
    for candidate in (BACKEND_DIR / ".env", PROJECT_ROOT / ".env"):
        if candidate.exists():
            _parse_dotenv_file(candidate)
            if loaded_from is None:
                loaded_from = candidate
    return loaded_from


ENV_FILE_PATH = load_backend_env()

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
FIREBASE_AUTH_TIMEOUT_SECONDS = float(os.getenv("FIREBASE_AUTH_TIMEOUT_SECONDS", "5"))
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oiswayqphopjvybxfhry.supabase.co").rstrip("/")
SUPABASE_SECRET_KEY = os.getenv("SUPABASE_SECRET_KEY", "")
SUPABASE_BUCKET = os.getenv("SUPABASE_BUCKET", "polydrug-reports")
SUPABASE_TIMEOUT_SECONDS = float(os.getenv("SUPABASE_TIMEOUT_SECONDS", "15"))

MAX_REPORT_FILE_BYTES = 15 * 1024 * 1024  # 15 MB
MAX_REQUEST_CONTENT_BYTES = 16 * 1024 * 1024  # 16 MB (15 MB PDF + multipart overhead)
MAX_JSON_REQUEST_BYTES = 1 * 1024 * 1024  # 1 MB max JSON payload for inference endpoints
PDF_STREAM_CHUNK_BYTES = 64 * 1024  # 64 KB
ALLOWED_REPORT_MIME_TYPE = "application/pdf"

RATE_LIMIT_WINDOW_SECONDS = int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60"))
RATE_LIMIT_PREDICT_MAX = int(os.getenv("RATE_LIMIT_PREDICT_MAX", "30"))
RATE_LIMIT_REPORTS_MAX = int(os.getenv("RATE_LIMIT_REPORTS_MAX", "20"))
RATE_LIMIT_READ_MAX = int(os.getenv("RATE_LIMIT_READ_MAX", "120"))

# Access Tier & Quota defaults (server-side enforcement)
GUEST_DAILY_PREDICTIONS = int(os.getenv("GUEST_DAILY_PREDICTIONS", "2"))
FREE_DAILY_PREDICTIONS = int(os.getenv("FREE_DAILY_PREDICTIONS", "50"))
FREE_MAX_SAVED_PREDICTIONS = int(os.getenv("FREE_MAX_SAVED_PREDICTIONS", "10"))
FREE_DAILY_PDF_UPLOADS = int(os.getenv("FREE_DAILY_PDF_UPLOADS", "5"))
PRO_DAILY_PREDICTIONS = int(os.getenv("PRO_DAILY_PREDICTIONS", "500"))
PRO_MAX_SAVED_PREDICTIONS = int(os.getenv("PRO_MAX_SAVED_PREDICTIONS", "500"))
PRO_DAILY_PDF_UPLOADS = int(os.getenv("PRO_DAILY_PDF_UPLOADS", "100"))
GUEST_SESSION_SECRET = os.getenv("POLYDRUG_GUEST_SECRET") or secrets.token_hex(32)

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
