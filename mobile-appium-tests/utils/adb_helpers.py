"""ADB shell and device-level diagnostic / lifecycle utilities."""

from __future__ import annotations
from dataclasses import dataclass
import re
import subprocess
import time


@dataclass
class PackageDiagnostics:
    installed: bool
    version_code: str = ""
    version_name: str = ""
    internet_granted: bool = False
    file_provider_registered: bool = False
    raw_snippet: str = ""


def run_adb(adb_path: str, udid: str | None, *args: str, timeout: int = 30) -> tuple[int, str]:
    cmd = [adb_path]
    if udid:
        cmd.extend(["-s", udid])
    cmd.extend(args)
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False)
        out = ((res.stdout or "") + ("\n" + res.stderr if res.stderr else "")).strip()
        return res.returncode, out
    except Exception as exc:
        return -1, str(exc)


def ensure_apk_installed(adb_path: str, udid: str, package_name: str, apk_path: str | None) -> tuple[bool, str]:
    rc, pm_out = run_adb(adb_path, udid, "shell", "pm", "path", package_name)
    if rc == 0 and "package:" in pm_out:
        return True, pm_out
    if not apk_path:
        return False, "Package not installed and no APK path available."
    rc_inst, inst_out = run_adb(adb_path, udid, "install", "-r", "-d", apk_path, timeout=90)
    return (rc_inst == 0 and "Success" in inst_out), inst_out


def get_package_diagnostics(adb_path: str, udid: str, package_name: str) -> PackageDiagnostics:
    rc, out = run_adb(adb_path, udid, "shell", "dumpsys", "package", package_name, timeout=20)
    if rc != 0 or f"Package [{package_name}]" not in out:
        return PackageDiagnostics(installed=False, raw_snippet=out[:400])

    vc = ""
    vn = ""
    m_vc = re.search(r"versionCode=(\d+)", out)
    m_vn = re.search(r"versionName=([^\s]+)", out)
    if m_vc:
        vc = m_vc.group(1)
    if m_vn:
        vn = m_vn.group(1)

    internet_ok = "android.permission.INTERNET: granted=true" in out
    fp_ok = f"{package_name}.fileprovider" in out
    return PackageDiagnostics(
        installed=True,
        version_code=vc,
        version_name=vn,
        internet_granted=internet_ok,
        file_provider_registered=fp_ok,
        raw_snippet=out[:600],
    )


def wake_and_unlock(adb_path: str, udid: str) -> None:
    run_adb(adb_path, udid, "shell", "input", "keyevent", "KEYCODE_WAKEUP")
    run_adb(adb_path, udid, "shell", "input", "keyevent", "82")
    run_adb(adb_path, udid, "shell", "wm", "dismiss-keyguard")


def set_device_network_offline(adb_path: str, udid: str, offline: bool) -> bool:
    """Toggle emulator/device connectivity cleanly using adb svc wifi/data + airplane mode."""
    state = "enable" if offline else "disable"
    svc = "disable" if offline else "enable"
    rc1, _ = run_adb(adb_path, udid, "shell", "cmd", "connectivity", "airplane-mode", state)
    run_adb(adb_path, udid, "shell", "svc", "wifi", svc)
    run_adb(adb_path, udid, "shell", "svc", "data", svc)
    time.sleep(1.0)
    return rc1 == 0


def set_font_scale(adb_path: str, udid: str, scale: float) -> bool:
    rc, _ = run_adb(adb_path, udid, "shell", "settings", "put", "system", "font_scale", f"{scale:.2f}")
    return rc == 0


def clear_logcat(adb_path: str, udid: str) -> None:
    run_adb(adb_path, udid, "logcat", "-c", timeout=10)


def dump_logcat(adb_path: str, udid: str, max_lines: int = 800) -> str:
    rc, out = run_adb(adb_path, udid, "logcat", "-d", "-v", "time", timeout=20)
    if rc != 0:
        return f"Unable to capture logcat: {out}"
    lines = out.splitlines()
    return "\n".join(lines[-max_lines:])


def scan_for_fatal_or_anr(logcat_text: str, package_name: str) -> list[str]:
    """Return any fatal AndroidRuntime crashes or ANR traces tied to the target package."""
    findings: list[str] = []
    lines = logcat_text.splitlines()
    for idx, line in enumerate(lines):
        if "FATAL EXCEPTION" in line:
            window = "\n".join(lines[idx : idx + 6])
            if package_name in window or "Process: com.polydrugai" in window:
                findings.append(window)
        elif f"ANR in {package_name}" in line:
            findings.append(line)
    return findings
