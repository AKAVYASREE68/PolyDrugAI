"""Suite 01: Application Installation, Packaging, Permissions & Cold Launch Tests (6 tests)."""

from __future__ import annotations
import pytest
from utils.adb_helpers import get_package_diagnostics


pytestmark = [pytest.mark.smoke]
CAT = "1. Install & Launch"


def test_001_apk_and_manifest_autodetected(mobile_env, case_meta):
    case_meta.set(
        "TC-MOB-001",
        CAT,
        "Auto-detect non-empty debug APK, package com.polydrugai.app, and MainActivity",
        "APK exists (>1 MB), package is com.polydrugai.app, launch activity is MainActivity",
    )
    assert mobile_env.apk_path is not None and mobile_env.apk_path.is_file()
    assert mobile_env.apk_size_bytes > 1_000_000
    assert mobile_env.package_name == "com.polydrugai.app"
    assert mobile_env.launch_activity.endswith("MainActivity")
    case_meta.actual = (
        f"Detected {mobile_env.apk_path.name} ({mobile_env.apk_size_bytes} bytes), "
        f"pkg={mobile_env.package_name}, act={mobile_env.launch_activity}"
    )


def test_002_package_installed_with_expected_version(mobile_env, case_meta):
    case_meta.set(
        "TC-MOB-002",
        CAT,
        "Verify app is installed on target Android device with versionName 2.0.0 and versionCode 2",
        "dumpsys package reports installed=True, versionName=2.0.0, versionCode=2",
    )
    diag = get_package_diagnostics(mobile_env.adb_path, mobile_env.device_udid, mobile_env.package_name)
    assert diag.installed
    assert diag.version_code == "2"
    assert diag.version_name == "2.0.0"
    case_meta.actual = f"Installed versionName={diag.version_name}, versionCode={diag.version_code}"


def test_003_internet_permission_granted(mobile_env, case_meta):
    case_meta.set(
        "TC-MOB-003",
        CAT,
        "Verify install-time android.permission.INTERNET is granted cleanly without runtime blockers",
        "dumpsys shows android.permission.INTERNET: granted=true",
    )
    diag = get_package_diagnostics(mobile_env.adb_path, mobile_env.device_udid, mobile_env.package_name)
    assert diag.internet_granted
    case_meta.actual = "android.permission.INTERNET granted=true verified via dumpsys package."


def test_004_fileprovider_authority_registered(mobile_env, case_meta):
    case_meta.set(
        "TC-MOB-004",
        CAT,
        "Verify androidx FileProvider authority com.polydrugai.app.fileprovider is declared",
        "FileProvider authority present in installed package metadata",
    )
    diag = get_package_diagnostics(mobile_env.adb_path, mobile_env.device_udid, mobile_env.package_name)
    assert diag.file_provider_registered
    case_meta.actual = "com.polydrugai.app.fileprovider verified in dumpsys package."


def test_005_cold_launch_reaches_auth_screen(appium_driver, mobile_env, pages, case_meta):
    case_meta.set(
        "TC-MOB-005",
        CAT,
        "Verify cold terminate + relaunch opens AuthScreen in active package com.polydrugai.app",
        "Current package is com.polydrugai.app and auth_guest_btn is visible",
    )
    appium_driver.terminate_app(mobile_env.package_name)
    appium_driver.activate_app(mobile_env.package_name)
    auth = pages["auth"]
    assert auth.is_displayed(timeout=20)
    assert appium_driver.current_package == mobile_env.package_name
    case_meta.actual = f"Cold launch landed on {appium_driver.current_package} / {appium_driver.current_activity}."


def test_006_auth_brand_header_and_theme_controls_render(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-006",
        CAT,
        "Verify PolyDrug AI brand identity, subtitle, and Dark/Light/System theme selector render",
        "Brand title 'PolyDrug AI', subtitle, and all 3 theme buttons render cleanly",
    )
    assert ensure_auth.wait_for_text("PolyDrug AI") is not None
    assert ensure_auth.wait_for_text("Controlled Drug Release") is not None
    for tag in ("theme_DARK", "theme_LIGHT", "theme_SYSTEM"):
        assert ensure_auth.scroll_to_tag(tag) is not None
    case_meta.actual = "Brand title, subtitle, and Dark/Light/System theme selector visible."
