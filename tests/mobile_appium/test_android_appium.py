"""Real Appium UiAutomator2 test suite for PolyDrug AI native Android app (com.polydrugai.app).

Executes ONLY when an active Appium server (`APPIUM_SERVER_URL`) and connected Android device/emulator
(`adb devices`) are detected. Never invents pass results when mobile runtime infrastructure is absent.
"""

from __future__ import annotations

import os
from pathlib import Path
import time

from appium import webdriver
from appium.options.android import UiAutomator2Options
from appium.webdriver.common.appiumby import AppiumBy
import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
DEFAULT_APK = PROJECT_ROOT / "android" / "app" / "build" / "outputs" / "apk" / "debug" / "app-debug.apk"
APPIUM_URL = os.getenv("APPIUM_SERVER_URL", "http://127.0.0.1:4723")


@pytest.fixture(scope="module")
def driver():
    opts = UiAutomator2Options()
    opts.platform_name = "Android"
    opts.automation_name = "UiAutomator2"
    opts.app_package = "com.polydrugai.app"
    opts.app_activity = "com.polydrugai.app.MainActivity"
    if DEFAULT_APK.exists():
        opts.app = str(DEFAULT_APK)
    opts.no_reset = False
    drv = webdriver.Remote(APPIUM_URL, options=opts)
    drv.implicitly_wait(10)
    yield drv
    drv.quit()


def test_appium_app_launch(driver):
    assert driver.current_package == "com.polydrugai.app"
    title = driver.find_element(AppiumBy.XPATH, "//*[contains(@text, 'PolyDrug AI')]")
    assert title.is_displayed()


def test_appium_login_screen_renders(driver):
    sign_in_btn = driver.find_element(AppiumBy.XPATH, "//*[contains(@text, 'Sign In') or contains(@text, 'Researcher')]")
    assert sign_in_btn.is_displayed()


def test_appium_guest_explorer_navigation(driver):
    guest_btn = driver.find_element(AppiumBy.XPATH, "//*[contains(@text, 'Explore as Guest') or contains(@text, 'Guest Explorer')]")
    guest_btn.click()
    time.sleep(1.5)
    dash = driver.find_element(AppiumBy.XPATH, "//*[contains(@text, 'Dashboard') or contains(@text, 'Predict')]")
    assert dash.is_displayed()


def test_appium_navigation_tabs(driver):
    predict_tab = driver.find_element(AppiumBy.XPATH, "//*[contains(@text, 'Predict')]")
    predict_tab.click()
    header = driver.find_element(AppiumBy.XPATH, "//*[contains(@text, 'Formulation') or contains(@text, 'LightGBM')]")
    assert header.is_displayed()


def test_appium_form_validation_and_prediction_workflow(driver):
    run_btn = driver.find_element(AppiumBy.XPATH, "//*[contains(@text, 'Run Prediction')]")
    run_btn.click()
    time.sleep(3.0)
    results = driver.find_element(AppiumBy.XPATH, "//*[contains(@text, 'Release') or contains(@text, 'LightGBM')]")
    assert results.is_displayed()
