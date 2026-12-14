"""Automatic discovery of JDK, Android SDK, ADB, aapt2, Node.js, Appium, device, and APK."""

from __future__ import annotations
from dataclasses import dataclass, field
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

from config.settings import ANDROID_DIR, REPO_ROOT


@dataclass
class MobileEnvironment:
    java_path: str | None = None
    java_version: str = ""
    android_sdk: Path | None = None
    adb_path: str | None = None
    adb_version: str = ""
    aapt2_path: str | None = None
    node_path: str | None = None
    node_version: str = ""
    appium_bin: str | None = None
    appium_version: str = ""
    uiautomator2_installed: bool = False
    device_udid: str | None = None
    device_model: str = ""
    android_version: str = ""
    api_level: str = ""
    apk_path: Path | None = None
    apk_size_bytes: int = 0
    package_name: str = "com.polydrugai.app"
    launch_activity: str = "com.polydrugai.app.MainActivity"
    python_exe: str = sys.executable
    issues: list[str] = field(default_factory=list)


def _run_capture(cmd: list[str], timeout: int = 12) -> tuple[int, str]:
    try:
        res = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
        out = (res.stdout or "") + ("\n" + res.stderr if res.stderr else "")
        return res.returncode, out.strip()
    except Exception as exc:
        return -1, str(exc)


def detect_android_sdk() -> Path | None:
    candidates = [
        os.getenv("ANDROID_HOME"),
        os.getenv("ANDROID_SDK_ROOT"),
        str(Path.home() / "AppData" / "Local" / "Android" / "Sdk"),
        str(Path.home() / "Library" / "Android" / "sdk"),
        "/usr/local/lib/android/sdk",
        "/opt/android-sdk",
    ]
    for raw in candidates:
        if raw:
            p = Path(raw)
            if p.exists() and (p / "platform-tools").exists():
                return p
    return None


def detect_adb(sdk: Path | None) -> str | None:
    exe_name = "adb.exe" if os.name == "nt" else "adb"
    if sdk:
        cand = sdk / "platform-tools" / exe_name
        if cand.exists():
            return str(cand)
    return shutil.which("adb")


def detect_aapt2(sdk: Path | None) -> str | None:
    exe_name = "aapt2.exe" if os.name == "nt" else "aapt2"
    if sdk and (sdk / "build-tools").exists():
        versions = sorted((sdk / "build-tools").iterdir(), reverse=True)
        for v in versions:
            cand = v / exe_name
            if cand.exists():
                return str(cand)
    return shutil.which("aapt2")


def detect_apk() -> Path | None:
    env_apk = os.getenv("ANDROID_APK_PATH")
    if env_apk and Path(env_apk).is_file():
        return Path(env_apk)
    primary = ANDROID_DIR / "app" / "build" / "outputs" / "apk" / "debug" / "app-debug.apk"
    if primary.is_file():
        return primary
    outputs_root = ANDROID_DIR / "app" / "build" / "outputs" / "apk"
    if outputs_root.exists():
        apks = sorted(outputs_root.rglob("*.apk"), key=lambda p: p.stat().st_mtime, reverse=True)
        if apks:
            return apks[0]
    return None


def inspect_apk_metadata(apk_path: Path | None, aapt2_path: str | None) -> tuple[str, str]:
    pkg = "com.polydrugai.app"
    act = "com.polydrugai.app.MainActivity"

    if apk_path and aapt2_path:
        rc, out = _run_capture([aapt2_path, "dump", "badging", str(apk_path)], timeout=15)
        if rc == 0:
            m_pkg = re.search(r"package:\s+name='([^']+)'", out)
            m_act = re.search(r"launchable-activity:\s+name='([^']+)'", out)
            if m_pkg:
                pkg = m_pkg.group(1)
            if m_act:
                raw_act = m_act.group(1)
                act = f"{pkg}{raw_act}" if raw_act.startswith(".") else raw_act
            return pkg, act

    # Static Gradle & Manifest fallback
    gradle_file = ANDROID_DIR / "app" / "build.gradle.kts"
    manifest_file = ANDROID_DIR / "app" / "src" / "main" / "AndroidManifest.xml"
    if gradle_file.exists():
        m_id = re.search(r'applicationId\s*=\s*"([^"]+)"', gradle_file.read_text(encoding="utf-8"))
        if m_id:
            pkg = m_id.group(1)
    if manifest_file.exists():
        txt = manifest_file.read_text(encoding="utf-8")
        m_main = re.search(r'<activity[^>]*android:name="([^"]+)"', txt)
        if m_main:
            raw_act = m_main.group(1)
            act = f"{pkg}{raw_act}" if raw_act.startswith(".") else raw_act
    return pkg, act


def detect_appium_binary() -> tuple[str | None, bool, str]:
    """Locate local Appium installation (appium-testing/node_modules or global) and check UiAutomator2."""
    local_dir = REPO_ROOT / "appium-testing"
    local_entry = local_dir / "node_modules" / "appium" / "index.js"
    node_bin = shutil.which("node")
    appium_global = shutil.which("appium")

    if local_entry.exists() and node_bin:
        rc, ver = _run_capture([node_bin, str(local_entry), "-v"], timeout=15)
        rc_d, drv = _run_capture([node_bin, str(local_entry), "driver", "list", "--installed"], timeout=20)
        return str(local_entry), ("uiautomator2" in drv.lower()), (ver.splitlines()[-1] if rc == 0 and ver else "")
    if appium_global:
        rc, ver = _run_capture([appium_global, "-v"], timeout=15)
        rc_d, drv = _run_capture([appium_global, "driver", "list", "--installed"], timeout=20)
        return appium_global, ("uiautomator2" in drv.lower()), (ver.splitlines()[-1] if rc == 0 and ver else "")
    return None, False, ""


def detect_mobile_environment() -> MobileEnvironment:
    """Detect all runtime dependencies, connected ADB device/emulator, and target APK metadata."""
    env = MobileEnvironment()

    env.java_path = shutil.which("java")
    if not env.java_path and os.getenv("JAVA_HOME"):
        cand = Path(os.environ["JAVA_HOME"]) / "bin" / ("java.exe" if os.name == "nt" else "java")
        if cand.exists():
            env.java_path = str(cand)
    if env.java_path:
        _, out = _run_capture([env.java_path, "-version"])
        env.java_version = out.splitlines()[0] if out else "unknown"
    else:
        env.issues.append("Java JDK not found in PATH or JAVA_HOME.")

    env.android_sdk = detect_android_sdk()
    env.adb_path = detect_adb(env.android_sdk)
    env.aapt2_path = detect_aapt2(env.android_sdk)
    if env.adb_path:
        rc, out = _run_capture([env.adb_path, "version"])
        if rc == 0 and out:
            env.adb_version = out.splitlines()[0]
    else:
        env.issues.append("ADB binary not found (install Android SDK platform-tools or set ANDROID_HOME).")

    env.node_path = shutil.which("node")
    if env.node_path:
        _, ver = _run_capture([env.node_path, "-v"])
        env.node_version = ver.strip()
    else:
        env.issues.append("Node.js not found in PATH.")

    env.appium_bin, env.uiautomator2_installed, env.appium_version = detect_appium_binary()
    if not env.appium_bin:
        env.issues.append("Appium 2 binary not found locally or globally.")
    elif not env.uiautomator2_installed:
        env.issues.append("Appium UiAutomator2 driver is not installed.")

    env.apk_path = detect_apk()
    if env.apk_path:
        env.apk_size_bytes = env.apk_path.stat().st_size
    else:
        env.issues.append("Debug APK not built yet at android/app/build/outputs/apk/debug/app-debug.apk.")

    env.package_name, env.launch_activity = inspect_apk_metadata(env.apk_path, env.aapt2_path)

    if env.adb_path:
        rc, dev_out = _run_capture([env.adb_path, "devices", "-l"], timeout=15)
        if rc == 0:
            forced = os.getenv("ANDROID_SERIAL")
            online_devices: list[tuple[str, str]] = []
            for line in dev_out.splitlines()[1:]:
                parts = line.split()
                if len(parts) >= 2 and parts[1] == "device":
                    online_devices.append((parts[0], line))
            if online_devices:
                chosen = next((d for d in online_devices if d[0] == forced), online_devices[0])
                env.device_udid = chosen[0]
                m_mod = re.search(r"model:(\S+)", chosen[1])
                env.device_model = m_mod.group(1) if m_mod else chosen[0]
                _, env.android_version = _run_capture(
                    [env.adb_path, "-s", env.device_udid, "shell", "getprop", "ro.build.version.release"]
                )
                _, env.api_level = _run_capture(
                    [env.adb_path, "-s", env.device_udid, "shell", "getprop", "ro.build.version.sdk"]
                )
            else:
                env.issues.append("No online Android emulator or USB device reported by `adb devices`.")

    return env
