"""Centralized settings, defaults, and capability builder for Appium + UiAutomator2."""

from __future__ import annotations
import os
from pathlib import Path
from appium.options.android import UiAutomator2Options

FRAMEWORK_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = FRAMEWORK_ROOT.parent
ANDROID_DIR = REPO_ROOT / "android"
REPORTS_DIR = Path(os.getenv("APPIUM_REPORTS_DIR", str(FRAMEWORK_ROOT / "reports")))
SCREENSHOTS_DIR = REPORTS_DIR / "screenshots"
LOGS_DIR = REPORTS_DIR / "logs"

APPIUM_HOST = os.getenv("APPIUM_HOST", "127.0.0.1")
APPIUM_PORT = int(os.getenv("APPIUM_PORT", "4723"))
APPIUM_URL = os.getenv("APPIUM_URL", f"http://{APPIUM_HOST}:{APPIUM_PORT}")

BACKEND_HOST = os.getenv("POLYDRUG_BACKEND_HOST", "127.0.0.1")
BACKEND_PORT = int(os.getenv("POLYDRUG_BACKEND_PORT", "5000"))
BACKEND_URL = os.getenv("POLYDRUG_BACKEND_URL", f"http://{BACKEND_HOST}:{BACKEND_PORT}")
EMULATOR_BACKEND_URL = os.getenv("POLYDRUG_EMULATOR_BACKEND_URL", f"http://10.0.2.2:{BACKEND_PORT}")

DEFAULT_EXPLICIT_WAIT_SEC = float(os.getenv("APPIUM_EXPLICIT_WAIT", "18"))
DEFAULT_SESSION_TIMEOUT_SEC = float(os.getenv("APPIUM_COMMAND_TIMEOUT", "120"))


def build_uiautomator2_options(
    *,
    udid: str | None,
    package_name: str,
    launch_activity: str,
    apk_path: str | None = None,
    no_reset: bool = True,
) -> UiAutomator2Options:
    """Create strict UiAutomator2Options optimized for Jetpack Compose testTags."""
    opts = UiAutomator2Options()
    opts.platform_name = "Android"
    opts.automation_name = "UiAutomator2"
    opts.device_name = udid or os.getenv("ANDROID_SERIAL") or "Android Device"
    if udid:
        opts.udid = udid
    opts.app_package = package_name
    opts.app_activity = launch_activity
    opts.app_wait_activity = f"{package_name}.*"
    if apk_path and not no_reset:
        opts.app = apk_path
    opts.no_reset = no_reset
    opts.new_command_timeout = 180
    opts.auto_grant_permissions = True

    # Jetpack Compose exposes Modifier.testTag via resource-id when testTagsAsResourceId = true
    opts.set_capability("appium:disableIdLocatorAutocompletion", True)
    opts.set_capability("appium:forceAppLaunch", True)
    opts.set_capability("appium:shouldTerminateApp", True)
    opts.set_capability("appium:adbExecTimeout", 60000)
    opts.set_capability("appium:uiautomator2ServerInstallTimeout", 60000)
    opts.set_capability("appium:uiautomator2ServerLaunchTimeout", 60000)
    # Prevent Compose infinite animations/cursors from stalling Appium waitForIdle
    opts.set_capability("appium:settings[waitForIdleTimeout]", 0)
    opts.set_capability("appium:settings[actionAcknowledgmentTimeout]", 0)
    return opts
