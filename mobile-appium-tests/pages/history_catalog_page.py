"""Page Object for CatalogAndHistoryScreen (Profile, Settings, API URL, History, PLGA Search)."""

from __future__ import annotations
from pages.base_page import BasePage


class HistoryCatalogPage(BasePage):
    PROFILE_TEXT = "hist_profile_text"
    QUOTA_TEXT = "hist_quota_text"
    API_URL_FIELD = "hist_api_url_field"
    SAVE_RECONNECT_BTN = "hist_save_reconnect_btn"
    API_ERROR_TEXT = "hist_api_error_text"
    API_STATUS_TEXT = "hist_api_status_text"
    SIGNOUT_BTN = "hist_signout_btn"
    REPORTS_CARD = "hist_reports_card"
    HISTORY_CARD = "hist_history_card"
    SEARCH_FIELD = "hist_search_field"
    DRUG_COUNT = "hist_drug_count"
    POLYMER_COUNT = "hist_polymer_count"

    def is_displayed(self, timeout: float | None = None) -> bool:
        return self.wait_tag(self.SIGNOUT_BTN, timeout=timeout) is not None

    def set_api_url_and_reconnect(self, url: str) -> None:
        self.type_in_tag(self.API_URL_FIELD, url, clear_first=True, scroll=True)
        self.tap_tag(self.SAVE_RECONNECT_BTN, scroll=True)

    def sign_out_to_auth(self) -> None:
        self.tap_tag(self.SIGNOUT_BTN, scroll=True)
        self.wait_tag("auth_guest_btn", timeout=10)

    def search_catalog(self, query: str) -> None:
        self.type_in_tag(self.SEARCH_FIELD, query, clear_first=True, scroll=True)

    def get_drug_count_label(self) -> str:
        return self.get_text_by_tag(self.DRUG_COUNT, scroll=True)

    def get_polymer_count_label(self) -> str:
        return self.get_text_by_tag(self.POLYMER_COUNT, scroll=True)

    def get_history_card_text(self) -> str:
        return self.get_text_by_tag(self.HISTORY_CARD, scroll=True)

    def parse_history_count(self) -> int:
        raw = self.get_history_card_text()
        import re

        m = re.search(r"Prediction History\s*\((\d+)\)", raw)
        return int(m.group(1)) if m else 0

    def delete_history_record_by_title(self, title: str) -> None:
        loc = self.by_desc_contains(f"Delete {title}")
        self.tap(loc, scroll=True)

    def tap_first_drug_item(self) -> None:
        from appium.webdriver.common.appiumby import AppiumBy

        loc = (AppiumBy.ANDROID_UIAUTOMATOR, 'new UiSelector().resourceIdMatches("hist_drug_item_.*")')
        self.tap(loc, scroll=True)

    def tap_first_polymer_item(self) -> None:
        from appium.webdriver.common.appiumby import AppiumBy

        loc = (AppiumBy.ANDROID_UIAUTOMATOR, 'new UiSelector().resourceIdMatches("hist_polymer_item_.*")')
        self.tap(loc, scroll=True)
