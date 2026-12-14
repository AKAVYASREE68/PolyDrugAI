"""Pytest session/function fixtures, failure diagnostics, and multi-format QA reporting."""

from __future__ import annotations
from dataclasses import dataclass, asdict
from pathlib import Path
import sys
import time
from typing import Any, Generator
import pytest

_FW_ROOT = str(Path(__file__).resolve().parent)
if _FW_ROOT not in sys.path:
    sys.path.insert(0, _FW_ROOT)

from appium import webdriver
from appium.webdriver.client_config import AppiumClientConfig

from config.settings import (
    APPIUM_PORT,
    APPIUM_URL,
    BACKEND_PORT,
    BACKEND_URL,
    DEFAULT_SESSION_TIMEOUT_SEC,
    LOGS_DIR,
    REPORTS_DIR,
    SCREENSHOTS_DIR,
    build_uiautomator2_options,
)
from pages.auth_page import AuthPage
from pages.base_page import BasePage
from pages.dashboard_page import DashboardPage
from pages.history_catalog_page import HistoryCatalogPage
from pages.prediction_page import PredictionPage
from pages.results_page import ResultsPage
from utils.adb_helpers import (
    clear_logcat,
    dump_logcat,
    ensure_apk_installed,
    set_device_network_offline,
    set_font_scale,
    wake_and_unlock,
)
from utils.env_detector import MobileEnvironment, detect_mobile_environment
from utils.process_manager import ManagedAppiumProcess, ManagedBackendProcess
from utils.report_generator import TestRecord, classify_root_cause, generate_all_reports


@dataclass
class CaseMeta:
    test_id: str = ""
    category: str = ""
    description: str = ""
    expected: str = ""
    actual: str = ""

    def set(self, test_id: str, category: str, description: str, expected: str, actual: str = "") -> None:
        self.test_id = test_id
        self.category = category
        self.description = description
        self.expected = expected
        if actual:
            self.actual = actual


class InfraContainer:
    def __init__(self) -> None:
        self.env: MobileEnvironment | None = None
        self.backend: ManagedBackendProcess | None = None
        self.appium: ManagedAppiumProcess | None = None
        self.driver: webdriver.Remote | None = None
        self.records: list[TestRecord] = []
        self.startup_error: str | None = None


_INFRA = InfraContainer()


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption(
        "--reports-dir",
        action="store",
        default=str(REPORTS_DIR),
        help="Output directory for HTML, Excel, PDF, JSON, and JUnit XML reports.",
    )


def pytest_configure(config: pytest.Config) -> None:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    LOGS_DIR.mkdir(parents=True, exist_ok=True)


@pytest.fixture(scope="session")
def mobile_env() -> Generator[MobileEnvironment, None, None]:
    env = detect_mobile_environment()
    _INFRA.env = env

    if not env.adb_path:
        pytest.fail("ADB executable could not be detected. Configure ANDROID_HOME / platform-tools.")
    if not env.device_udid:
        pytest.fail(
            "No online Android emulator or physical USB device detected (`adb devices`). "
            "Connect a device or start an Android 14 emulator before running Appium tests."
        )
    if not env.apk_path:
        pytest.fail(
            "Target APK not found at android/app/build/outputs/apk/debug/app-debug.apk. "
            "Run `:app:assembleDebug -PPOLYDRUG_API_URL=http://10.0.2.2:5000` first."
        )

    wake_and_unlock(env.adb_path, env.device_udid)
    installed, inst_detail = ensure_apk_installed(
        env.adb_path,
        env.device_udid,
        env.package_name,
        str(env.apk_path),
    )
    if not installed:
        pytest.fail(f"Failed to install APK {env.apk_path}: {inst_detail}")

    backend = ManagedBackendProcess(port=BACKEND_PORT, python_exe=env.python_exe)
    ok_be, be_msg = backend.start(timeout_sec=45)
    if not ok_be:
        pytest.fail(f"Failed to prepare Flask ML backend: {be_msg}")
    _INFRA.backend = backend

    appium_proc = ManagedAppiumProcess(appium_bin=env.appium_bin, port=APPIUM_PORT)
    ok_ap, ap_msg = appium_proc.start(timeout_sec=40)
    if not ok_ap:
        backend.stop()
        pytest.fail(f"Failed to start Appium server: {ap_msg}")
    _INFRA.appium = appium_proc

    clear_logcat(env.adb_path, env.device_udid)
    yield env

    # Capture session logcat cleanly before stopping processes
    try:
        full_log = dump_logcat(env.adb_path, env.device_udid, max_lines=1500)
        (LOGS_DIR / "session-logcat.txt").write_text(full_log, encoding="utf-8")
        # Always restore network and normal font scale on teardown
        set_device_network_offline(env.adb_path, env.device_udid, offline=False)
        set_font_scale(env.adb_path, env.device_udid, 1.0)
    except Exception:
        pass

    if _INFRA.driver is not None:
        try:
            _INFRA.driver.quit()
        except Exception:
            pass
        _INFRA.driver = None

    appium_proc.stop()
    backend.stop()


@pytest.fixture(scope="session")
def appium_driver(mobile_env: MobileEnvironment) -> webdriver.Remote:
    if _INFRA.driver is not None:
        return _INFRA.driver

    opts = build_uiautomator2_options(
        udid=mobile_env.device_udid,
        package_name=mobile_env.package_name,
        launch_activity=mobile_env.launch_activity,
        apk_path=str(mobile_env.apk_path),
        no_reset=True,
    )
    client_cfg = AppiumClientConfig(remote_server_addr=APPIUM_URL, timeout=DEFAULT_SESSION_TIMEOUT_SEC)
    driver = webdriver.Remote(command_executor=APPIUM_URL, options=opts, client_config=client_cfg)
    driver.implicitly_wait(0)
    _INFRA.driver = driver
    return driver


@pytest.fixture
def case_meta(request: pytest.FixtureRequest) -> CaseMeta:
    meta = CaseMeta(
        test_id=request.node.name.upper(),
        category="General",
        description=request.node.name,
        expected="Expected behavior verified without errors.",
    )
    request.node._case_meta = meta  # type: ignore[attr-defined]
    return meta


@pytest.fixture
def pages(appium_driver: webdriver.Remote) -> dict[str, Any]:
    return {
        "base": BasePage(appium_driver),
        "auth": AuthPage(appium_driver),
        "dash": DashboardPage(appium_driver),
        "pred": PredictionPage(appium_driver),
        "res": ResultsPage(appium_driver),
        "hist": HistoryCatalogPage(appium_driver),
    }


@pytest.fixture
def ensure_auth(appium_driver: webdriver.Remote, mobile_env: MobileEnvironment, pages: dict[str, Any]) -> AuthPage:
    """Guarantee test begins cleanly on AuthScreen with Login mode active and Portrait orientation."""
    auth: AuthPage = pages["auth"]
    hist: HistoryCatalogPage = pages["hist"]

    try:
        if appium_driver.orientation != "PORTRAIT":
            appium_driver.orientation = "PORTRAIT"
    except Exception:
        pass

    if auth.tag_exists_now(auth.GUEST_BTN):
        auth.ensure_login_mode()
        auth.scroll_to_top(steps=3)
        return auth

    if auth.tag_exists_now(BasePage.NAV_HISTORY):
        auth.go_history()
        hist.sign_out_to_auth()
        auth.ensure_login_mode()
        auth.scroll_to_top(steps=3)
        return auth

    # Cold restart fallback if dialog/viewer was open
    appium_driver.terminate_app(mobile_env.package_name)
    appium_driver.activate_app(mobile_env.package_name)
    auth.is_displayed(timeout=20)
    auth.ensure_login_mode()
    return auth


@pytest.fixture
def ensure_guest_dashboard(ensure_auth: AuthPage, pages: dict[str, Any]) -> DashboardPage:
    """Guarantee test begins cleanly on DashboardScreen inside a fresh Guest Explorer session."""
    ensure_auth.enter_guest_mode()
    dash: DashboardPage = pages["dash"]
    dash.is_displayed(timeout=15)
    dash.scroll_to_top(steps=3)
    return dash


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo):
    outcome = yield
    report = outcome.get_result()

    # Record outcome once per test (prefer 'call' phase, or 'setup' if skipped/failed in setup)
    if report.when == "setup" and (report.skipped or report.failed):
        should_record = True
    elif report.when == "call":
        should_record = True
    else:
        should_record = False

    if not should_record:
        return

    meta: CaseMeta = getattr(item, "_case_meta", None) or CaseMeta(
        test_id=item.name,
        category=item.module.__name__.split(".")[-1] if getattr(item, "module", None) else "Mobile",
        description=item.name,
        expected="Expected behavior verified.",
    )

    screenshot_file = ""
    if report.failed:
        status = "FAIL"
        longrepr_str = str(report.longrepr or "Assertion or WebDriver failure")
        last_lines = [ln.strip() for ln in longrepr_str.splitlines() if ln.strip()]
        actual = " | ".join(last_lines[-4:])[:500]
        root_cause = classify_root_cause(longrepr_str)
        if _INFRA.driver is not None:
            safe_id = "".join(c if c.isalnum() or c in "-_" else "_" for c in (meta.test_id or item.name))
            shot_path = SCREENSHOTS_DIR / f"{safe_id}_failure.png"
            try:
                _INFRA.driver.save_screenshot(str(shot_path))
                screenshot_file = str(shot_path)
            except Exception:
                pass
        if _INFRA.env and _INFRA.env.adb_path and _INFRA.env.device_udid:
            try:
                safe_id = "".join(c if c.isalnum() or c in "-_" else "_" for c in (meta.test_id or item.name))
                (LOGS_DIR / f"{safe_id}_logcat.txt").write_text(
                    dump_logcat(_INFRA.env.adb_path, _INFRA.env.device_udid, max_lines=150),
                    encoding="utf-8",
                )
            except Exception:
                pass
    elif report.skipped:
        status = "SKIP"
        reason = "Skipped"
        if isinstance(report.longrepr, tuple) and len(report.longrepr) >= 3:
            reason = str(report.longrepr[2]).replace("Skipped:", "").strip()
        actual = reason
        root_cause = "Skipped / Manual Intervention or Non-Applicable Feature"
    else:
        status = "PASS"
        actual = meta.actual or meta.expected
        root_cause = "None"

    _INFRA.records.append(
        TestRecord(
            test_id=meta.test_id or item.name,
            category=meta.category,
            description=meta.description,
            expected_result=meta.expected,
            actual_result=actual,
            status=status,
            duration_sec=float(getattr(report, "duration", 0.0)),
            screenshot_path=screenshot_file,
            root_cause=root_cause,
            nodeid=item.nodeid,
        )
    )


def pytest_sessionfinish(session: pytest.Session, exitstatus: int) -> None:
    if not _INFRA.records:
        return
    reports_dir = Path(session.config.getoption("--reports-dir", default=str(REPORTS_DIR)))
    env_dict: dict[str, Any] = {}
    if _INFRA.env is not None:
        env_dict = asdict(_INFRA.env)
        env_dict["android_sdk"] = str(_INFRA.env.android_sdk) if _INFRA.env.android_sdk else ""
        env_dict["apk_path"] = str(_INFRA.env.apk_path) if _INFRA.env.apk_path else ""

    paths = generate_all_reports(_INFRA.records, env_dict, reports_dir)
    print("\n=== PolyDrug AI Appium Pytest QA Reports Generated ===")
    for fmt, p in paths.items():
        print(f"  [{fmt.upper()}] {p}")
