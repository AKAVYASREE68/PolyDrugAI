"""Base Page Object providing explicit waits, Compose resourceId locators, scrolling, and gestures."""

from __future__ import annotations
import time
from typing import Any
from appium.webdriver.common.appiumby import AppiumBy
from selenium.common.exceptions import (
    NoSuchElementException,
    StaleElementReferenceException,
    TimeoutException,
    WebDriverException,
)
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

from config.settings import DEFAULT_EXPLICIT_WAIT_SEC


class BasePage:
    """Shared POM primitives for Jetpack Compose screens under UiAutomator2."""

    NAV_DASHBOARD = "nav_dashboard"
    NAV_PREDICT = "nav_predict"
    NAV_RESULTS = "nav_results"
    NAV_HISTORY = "nav_history"

    THEME_DARK = "theme_DARK"
    THEME_LIGHT = "theme_LIGHT"
    THEME_SYSTEM = "theme_SYSTEM"

    def __init__(self, driver: Any, default_wait: float = DEFAULT_EXPLICIT_WAIT_SEC) -> None:
        self.driver = driver
        self.default_wait = default_wait

    @staticmethod
    def by_tag(tag: str) -> tuple[str, str]:
        return (AppiumBy.ANDROID_UIAUTOMATOR, f'new UiSelector().resourceId("{tag}")')

    @staticmethod
    def by_text_contains(fragment: str) -> tuple[str, str]:
        safe = fragment.replace('"', '\\"')
        return (AppiumBy.ANDROID_UIAUTOMATOR, f'new UiSelector().textContains("{safe}")')

    @staticmethod
    def by_text_exact(exact: str) -> tuple[str, str]:
        safe = exact.replace('"', '\\"')
        return (AppiumBy.ANDROID_UIAUTOMATOR, f'new UiSelector().text("{safe}")')

    @staticmethod
    def by_desc_contains(fragment: str) -> tuple[str, str]:
        safe = fragment.replace('"', '\\"')
        return (AppiumBy.ANDROID_UIAUTOMATOR, f'new UiSelector().descriptionContains("{safe}")')

    def wait_visible(self, locator: tuple[str, str], timeout: float | None = None):
        wait = WebDriverWait(
            self.driver,
            timeout if timeout is not None else self.default_wait,
            ignored_exceptions=(NoSuchElementException, StaleElementReferenceException),
        )
        return wait.until(EC.presence_of_element_located(locator))

    def wait_tag(self, tag: str, timeout: float | None = None):
        return self.wait_visible(self.by_tag(tag), timeout=timeout)

    def exists_now(self, locator: tuple[str, str]) -> bool:
        try:
            els = self.driver.find_elements(*locator)
            return len(els) > 0
        except WebDriverException:
            return False

    def tag_exists_now(self, tag: str) -> bool:
        return self.exists_now(self.by_tag(tag))

    def wait_until_gone(self, locator: tuple[str, str], timeout: float = 8.0) -> bool:
        try:
            WebDriverWait(self.driver, timeout).until(
                lambda d: len(d.find_elements(*locator)) == 0
            )
            return True
        except TimeoutException:
            return False

    def screen_rect(self) -> dict[str, int]:
        return self.driver.get_window_rect()

    def swipe_vertical(self, direction: str = "down", percent: float = 0.65) -> None:
        """Scroll viewport safely using W3C UiAutomator2 scrollGesture (avoids system gesture bars)."""
        rect = self.screen_rect()
        w = int(rect.get("width", 1080))
        h = int(rect.get("height", 2400))
        try:
            self.driver.execute_script(
                "mobile: scrollGesture",
                {
                    "left": int(w * 0.12),
                    "top": int(h * 0.20),
                    "width": int(w * 0.76),
                    "height": int(h * 0.58),
                    "direction": direction,
                    "percent": percent,
                },
            )
        except WebDriverException:
            pass

    def scroll_to_top(self, steps: int = 4) -> None:
        for _ in range(steps):
            self.swipe_vertical(direction="up", percent=0.75)

    def scroll_to(self, locator: tuple[str, str], max_swipes: int = 7, timeout_each: float = 1.2):
        """Find element with automatic scroll down (then up from top) so Portrait & Landscape work equally."""
        try:
            return self.wait_visible(locator, timeout=timeout_each)
        except TimeoutException:
            pass

        for _ in range(max_swipes):
            self.swipe_vertical(direction="down", percent=0.65)
            if self.exists_now(locator):
                return self.wait_visible(locator, timeout=2.5)

        self.scroll_to_top(steps=max_swipes)
        if self.exists_now(locator):
            return self.wait_visible(locator, timeout=2.5)

        for _ in range(max_swipes):
            self.swipe_vertical(direction="down", percent=0.65)
            if self.exists_now(locator):
                return self.wait_visible(locator, timeout=2.5)

        # Final standard explicit wait to produce rich TimeoutException diagnostics
        return self.wait_visible(locator, timeout=self.default_wait)

    def scroll_to_tag(self, tag: str, max_swipes: int = 7):
        return self.scroll_to(self.by_tag(tag), max_swipes=max_swipes)

    def tap_element(self, el, avoid_bottom_bar: bool = True) -> None:
        """Tap element center via UiAutomator2 mobile: clickGesture for Compose Boxes, with click fallback."""
        try:
            rect = el.rect
            w = rect.get("width", 0)
            h = rect.get("height", 0)
            if w > 0 and h > 0:
                cx = int(rect["x"] + w / 2)
                cy = int(rect["y"] + h / 2)
                win = self.screen_rect()
                win_h = int(win.get("height", 2400))
                if avoid_bottom_bar and cy > int(win_h * 0.82):
                    self.swipe_vertical(direction="down", percent=0.35)
                    rect = el.rect
                    cx = int(rect["x"] + rect["width"] / 2)
                    cy = int(rect["y"] + rect["height"] / 2)
                self.driver.execute_script("mobile: clickGesture", {"x": cx, "y": cy})
                return
        except WebDriverException:
            pass
        el.click()

    def tap(self, locator: tuple[str, str], scroll: bool = True):
        el = self.scroll_to(locator) if scroll else self.wait_visible(locator)
        self.tap_element(el, avoid_bottom_bar=scroll)
        return el

    def tap_tag(self, tag: str, scroll: bool = True):
        return self.tap(self.by_tag(tag), scroll=scroll)

    def type_in_tag(self, tag: str, value: str, clear_first: bool = True, scroll: bool = True) -> None:
        el = self.scroll_to_tag(tag) if scroll else self.wait_tag(tag)
        self.tap_element(el, avoid_bottom_bar=scroll)
        el = self.wait_tag(tag)
        cls_name = el.get_attribute("className") or ""
        if "EditText" not in cls_name:
            nested = el.find_elements(AppiumBy.CLASS_NAME, "android.widget.EditText")
            if nested:
                el = nested[0]
        if clear_first:
            try:
                el.clear()
            except WebDriverException:
                pass
        if value:
            el.send_keys(value)
        try:
            self.driver.hide_keyboard()
        except WebDriverException:
            pass

    def get_text_by_tag(self, tag: str, scroll: bool = True) -> str:
        el = self.scroll_to_tag(tag) if scroll else self.wait_tag(tag)
        return self.read_element_text(el)

    @staticmethod
    def read_element_text(el) -> str:
        txt = el.text or ""
        if txt.strip():
            return txt.strip()
        try:
            for child in el.find_elements(AppiumBy.CLASS_NAME, "android.widget.TextView"):
                if child.text and child.text.strip():
                    txt += (" " if txt else "") + child.text.strip()
        except WebDriverException:
            pass
        return txt.strip()

    def is_enabled(self, tag: str, scroll: bool = True) -> bool:
        el = self.scroll_to_tag(tag) if scroll else self.wait_tag(tag)
        val = el.get_attribute("enabled")
        return str(val).lower() == "true"

    def page_source_contains(self, substring: str, timeout: float | None = None) -> bool:
        wait = WebDriverWait(self.driver, timeout if timeout is not None else self.default_wait)
        try:
            return wait.until(lambda d: substring in (d.page_source or ""))
        except TimeoutException:
            return False

    def collect_visible_texts(self) -> list[str]:
        els = self.driver.find_elements(AppiumBy.CLASS_NAME, "android.widget.TextView")
        return [e.text.strip() for e in els if e.text and e.text.strip()]

    def select_theme(self, mode: str) -> None:
        mapping = {"DARK": self.THEME_DARK, "LIGHT": self.THEME_LIGHT, "SYSTEM": self.THEME_SYSTEM}
        tag = mapping[mode.upper()]
        self.tap_tag(tag, scroll=True)

    # Bottom Navigation Shortcuts (always anchored in Scaffold bottomBar)
    def go_dashboard(self) -> None:
        self.tap_tag(self.NAV_DASHBOARD, scroll=False)
        self.wait_tag("dash_header")

    def go_predict(self) -> None:
        self.tap_tag(self.NAV_PREDICT, scroll=False)
        self.wait_tag("pred_run_btn", timeout=10)

    def go_results(self) -> None:
        self.tap_tag(self.NAV_RESULTS, scroll=False)
        self.wait_tag("res_tab_profile", timeout=10)

    def go_history(self) -> None:
        self.tap_tag(self.NAV_HISTORY, scroll=False)
        self.wait_tag("hist_signout_btn", timeout=10)

    def wait_for_text(self, text_fragment: str, timeout: float | None = None, scroll: bool = False):
        loc = self.by_text_contains(text_fragment)
        if scroll:
            return self.scroll_to(loc)
        return self.wait_visible(loc, timeout=timeout)

    def set_orientation(self, orientation: str) -> str:
        target = orientation.upper()
        self.driver.orientation = target
        time.sleep(0.6)
        return self.driver.orientation
