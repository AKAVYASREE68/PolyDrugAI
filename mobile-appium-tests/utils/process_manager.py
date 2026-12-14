"""Managed subprocess lifecycle for Flask ML backend and Appium 2 server."""

from __future__ import annotations
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
import requests

from config.settings import APPIUM_HOST, APPIUM_PORT, BACKEND_HOST, BACKEND_PORT, LOGS_DIR, REPO_ROOT


def is_backend_ready(base_url: str = f"http://{BACKEND_HOST}:{BACKEND_PORT}") -> tuple[bool, str]:
    try:
        r = requests.get(f"{base_url}/api/health", timeout=4)
        if r.ok:
            data = r.json()
            return True, f"{data.get('models_loaded', '?')}/{data.get('total_models', '?')} ML models ready"
        return False, f"HTTP {r.status_code}"
    except Exception as exc:
        return False, str(exc)


def is_appium_ready(appium_url: str = f"http://{APPIUM_HOST}:{APPIUM_PORT}") -> tuple[bool, str]:
    try:
        r = requests.get(f"{appium_url}/status", timeout=4)
        if r.ok:
            return True, f"Appium HTTP {r.status_code}"
        return False, f"HTTP {r.status_code}"
    except Exception as exc:
        return False, str(exc)


class ManagedBackendProcess:
    """Starts an isolated real 7-model Flask server on 0.0.0.0:5000 if not already running."""

    def __init__(self, port: int = BACKEND_PORT, python_exe: str | None = None) -> None:
        self.port = port
        self.python_exe = python_exe or self._resolve_python()
        self.proc: subprocess.Popen[str] | None = None
        self.log_path = LOGS_DIR / "flask-backend.log"
        self._log_file = None

    @staticmethod
    def _resolve_python() -> str:
        win = REPO_ROOT / ".venv" / "Scripts" / "python.exe"
        nix = REPO_ROOT / ".venv" / "bin" / "python"
        if win.exists():
            return str(win)
        if nix.exists():
            return str(nix)
        return sys.executable

    def start(self, timeout_sec: int = 45) -> tuple[bool, str]:
        ready, msg = is_backend_ready(f"http://127.0.0.1:{self.port}")
        if ready:
            return True, f"Reusing running Flask ML API ({msg})"

        LOGS_DIR.mkdir(parents=True, exist_ok=True)
        self._log_file = self.log_path.open("w", encoding="utf-8")
        env = os.environ.copy()
        env["PYTHONPATH"] = str(REPO_ROOT)
        env["POLYDRUG_API_HOST"] = "0.0.0.0"
        env["POLYDRUG_API_PORT"] = str(self.port)
        # Allow sustained multi-preset E2E UI runs without triggering daily 2-run cap mid-suite
        env.setdefault("GUEST_DAILY_PREDICTIONS", os.getenv("E2E_GUEST_LIMIT", "200"))
        env.setdefault("RATE_LIMIT_PREDICT_MAX", os.getenv("E2E_RATE_LIMIT_PREDICT", "250"))
        env.setdefault("RATE_LIMIT_READ_MAX", "1000")

        cmd = [self.python_exe, "-m", "backend.app"]
        self.proc = subprocess.Popen(
            cmd,
            cwd=str(REPO_ROOT),
            env=env,
            stdout=self._log_file,
            stderr=subprocess.STDOUT,
            text=True,
        )

        deadline = time.monotonic() + timeout_sec
        while time.monotonic() < deadline:
            if self.proc.poll() is not None:
                return False, f"Flask exited early with code {self.proc.returncode}"
            ok, info = is_backend_ready(f"http://127.0.0.1:{self.port}")
            if ok:
                return True, f"Started Flask ML API on 0.0.0.0:{self.port} ({info})"
            time.sleep(0.8)

        self.stop()
        return False, f"Timed out waiting {timeout_sec}s for Flask ML backend"

    def stop(self) -> None:
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
        if self._log_file:
            self._log_file.close()
            self._log_file = None


class ManagedAppiumProcess:
    """Starts local Appium 2 server if /status is not already reachable."""

    def __init__(self, appium_bin: str | None, port: int = APPIUM_PORT) -> None:
        self.appium_bin = appium_bin
        self.port = port
        self.proc: subprocess.Popen[str] | None = None
        self.log_path = LOGS_DIR / "appium-server.log"

    def start(self, timeout_sec: int = 35) -> tuple[bool, str]:
        ok, msg = is_appium_ready(f"http://127.0.0.1:{self.port}")
        if ok:
            return True, f"Reusing running Appium server ({msg})"
        if not self.appium_bin:
            return False, "Appium server unreachable and binary path not detected."

        LOGS_DIR.mkdir(parents=True, exist_ok=True)
        if self.appium_bin.endswith(".js"):
            node = shutil.which("node") or "node"
            cmd = [
                node,
                self.appium_bin,
                "--base-path",
                "/",
                "--port",
                str(self.port),
                "--log",
                str(self.log_path),
            ]
            cwd = str(Path(self.appium_bin).parent.parent.parent)
        else:
            cmd = [
                self.appium_bin,
                "--base-path",
                "/",
                "--port",
                str(self.port),
                "--log",
                str(self.log_path),
            ]
            cwd = str(REPO_ROOT)

        self.proc = subprocess.Popen(
            cmd,
            cwd=cwd,
            env=os.environ.copy(),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            text=True,
        )

        deadline = time.monotonic() + timeout_sec
        while time.monotonic() < deadline:
            if self.proc.poll() is not None:
                return False, f"Appium exited early ({self.proc.returncode}); check {self.log_path}"
            ok, info = is_appium_ready(f"http://127.0.0.1:{self.port}")
            if ok:
                return True, f"Started Appium server on 127.0.0.1:{self.port} ({info})"
            time.sleep(0.8)

        self.stop()
        return False, f"Timed out waiting {timeout_sec}s for Appium server /status"

    def stop(self) -> None:
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
