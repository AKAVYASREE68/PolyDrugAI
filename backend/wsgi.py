"""Production WSGI entrypoint for Gunicorn on Render."""

from __future__ import annotations
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.config.settings import load_backend_env

load_backend_env()
from backend.app import create_app

app = create_app()
