"""Probe Android Appium runtime availability, execute tests if ready, or emit honest NOT EXECUTED reports."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import urllib.request

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
APK_PATH = PROJECT_ROOT / "android" / "app" / "build" / "outputs" / "apk" / "debug" / "app-debug.apk"

PLANNED_CASES = [
    ("test_appium_app_launch", "App Launch & Activity Verification", "com.polydrugai.app launches MainActivity and renders PolyDrug AI title"),
    ("test_appium_login_screen_renders", "Login Screen Verification", "Email/Password, Google Sign-In, and Guest controls display"),
    ("test_appium_guest_explorer_navigation", "Guest Explorer Mode Entry", "Guest Explorer transitions into workspace cleanly"),
    ("test_appium_navigation_tabs", "Bottom Navigation Switching", "Predict tab opens formulation prediction controls"),
    ("test_appium_form_validation_and_prediction_workflow", "Form Validation & Prediction Run", "Preset/input validation submits to /api/predict and displays release results"),
]


def _check_adb_devices() -> tuple[bool, list[str], str]:
    adb = shutil.which("adb")
    if not adb:
        win_adb = Path(r"C:\Users\kavya\AppData\Local\Android\Sdk\platform-tools\adb.exe")
        if win_adb.exists():
            adb = str(win_adb)
    if not adb:
        return False, [], "adb binary not found"
    try:
        proc = subprocess.run([adb, "devices"], capture_output=True, text=True, timeout=10)
        lines = [l.strip() for l in proc.stdout.splitlines()[1:] if l.strip() and not l.startswith("*")]
        connected = [l for l in lines if l.endswith("\tdevice") or " device" in l]
        return len(connected) > 0, connected, f"adb devices output: {lines}"
    except Exception as exc:
        return False, [], f"adb error: {exc}"


def _check_appium_server(url: str) -> tuple[bool, str]:
    try:
        with urllib.request.urlopen(f"{url.rstrip('/')}/status", timeout=3) as resp:
            return resp.status == 200, f"HTTP {resp.status}"
    except Exception as exc:
        return False, f"Server unreachable at {url}: {exc}"


def main() -> int:
    parser = argparse.ArgumentParser(description="Run PolyDrug AI Appium mobile suite if environment is ready.")
    parser.add_argument("--output-dir", type=Path, default=Path("test-results/appium"))
    args = parser.parse_args()

    appium_url = os.getenv("APPIUM_SERVER_URL", "http://127.0.0.1:4723")
    has_device, devices, adb_msg = _check_adb_devices()
    has_appium, appium_msg = _check_appium_server(appium_url)
    has_apk = APK_PATH.exists()

    args.output_dir.mkdir(parents=True, exist_ok=True)
    kvm_exists = Path("/dev/kvm").exists() if os.name != "nt" else None

    if has_device and has_appium and has_apk:
        xml_path = args.output_dir / "appium-junit.xml"
        proc = subprocess.run(
            [sys.executable, "-m", "pytest", "tests/mobile_appium/test_android_appium.py", "-v", f"--junitxml={xml_path}"],
            cwd=str(PROJECT_ROOT),
            capture_output=True,
            text=True,
            timeout=300,
        )
        payload = {
            "executed": True,
            "appium_server": appium_url,
            "connected_devices": devices,
            "apk_path": str(APK_PATH),
            "exit_code": proc.returncode,
            "stdout": proc.stdout,
            "stderr": proc.stderr,
        }
        (args.output_dir / "appium-test-report.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
        (args.output_dir / "appium-test-report.md").write_text(
            f"# PolyDrug AI — Appium Mobile UI Report\n\n- **Executed:** True\n- **Exit Code:** {proc.returncode}\n\n```text\n{proc.stdout}\n```\n",
            encoding="utf-8",
        )
        return proc.returncode

    reason_parts = []
    if not has_apk:
        reason_parts.append(f"Debug APK missing at {APK_PATH}")
    if not has_device:
        reason_parts.append(f"No online Android emulator/physical device connected ({adb_msg})")
    if not has_appium:
        reason_parts.append(f"Appium server not running ({appium_msg})")
    if kvm_exists is False:
        reason_parts.append("/dev/kvm hardware acceleration unavailable on Linux runner")
    reason = "; ".join(reason_parts)

    cases = [
        {
            "test_name": tc_id,
            "feature": feature,
            "suite": "Appium UiAutomator2 (Android)",
            "status": "NOT EXECUTED",
            "duration_s": 0.0,
            "expected": expected,
            "actual": reason,
            "failure_reason": "",
        }
        for tc_id, feature, expected in PLANNED_CASES
    ]
    payload = {
        "executed": False,
        "reason": reason,
        "diagnostics": {
            "apk_present": has_apk,
            "adb_has_device": has_device,
            "adb_detail": adb_msg,
            "appium_reachable": has_appium,
            "appium_detail": appium_msg,
            "linux_kvm_available": kvm_exists,
        },
        "total": len(cases),
        "passed": 0,
        "failed": 0,
        "skipped": 0,
        "not_executed": len(cases),
        "cases": cases,
    }
    (args.output_dir / "appium-test-report.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")

    md = [
        "# PolyDrug AI — Appium Mobile UI Test Report",
        "",
        "- **Execution Status:** **NOT EXECUTED**",
        f"- **Exact Reason:** {reason}",
        "- **Test Suite Location:** `tests/mobile_appium/test_android_appium.py`",
        "",
        "## Planned Appium Cases (Marked NOT EXECUTED — Not Fabricated)",
        "",
        "| Test Case | Feature | Expected | Status |",
        "|---|---|---|---|",
    ]
    for c in cases:
        md.append(f"| `{c['test_name']}` | {c['feature']} | {c['expected']} | **{c['status']}** |")
    (args.output_dir / "appium-test-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"Appium suite NOT EXECUTED: {reason}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
