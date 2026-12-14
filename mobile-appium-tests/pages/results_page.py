"""Page Object for ResultsAndComparisonScreen (Curves, Toggles, Comparison, Local/Cloud PDF)."""

from __future__ import annotations
from typing import Any
from selenium.common.exceptions import WebDriverException
from pages.base_page import BasePage


class ResultsPage(BasePage):
    TAB_PROFILE = "res_tab_profile"
    TAB_COMPARE = "res_tab_compare"
    TOGGLE_CLIPPED = "res_toggle_clipped"
    TOGGLE_RAW = "res_toggle_raw"
    EMPTY_CARD = "res_empty_card"
    CHART_CARD = "res_chart_card"
    CANVAS = "res_canvas"
    PDF_CARD = "res_pdf_card"
    UPLOAD_PDF_BTN = "res_upload_pdf_btn"
    LOCAL_PDF_BTN = "res_local_pdf_btn"
    PDF_STATUS = "res_pdf_status"
    PDF_ERROR = "res_pdf_error"
    WARNINGS_CARD = "res_warnings_card"
    COMPARE_BTN = "res_compare_btn"

    def is_displayed(self, timeout: float | None = None) -> bool:
        return self.wait_tag(self.TAB_PROFILE, timeout=timeout) is not None

    def open_profile_tab(self) -> None:
        self.scroll_to_top(steps=4)
        self.tap_tag(self.TAB_PROFILE, scroll=False)

    def open_compare_tab(self) -> None:
        self.scroll_to_top(steps=4)
        self.tap_tag(self.TAB_COMPARE, scroll=False)
        self.wait_tag(self.COMPARE_BTN, timeout=8)

    def select_clipped_mode(self) -> None:
        self.scroll_to_top(steps=4)
        self.tap_tag(self.TOGGLE_CLIPPED, scroll=False)

    def select_raw_mode(self) -> None:
        self.scroll_to_top(steps=4)
        self.tap_tag(self.TOGGLE_RAW, scroll=False)

    def get_chart_card_text(self) -> str:
        return self.get_text_by_tag(self.CHART_CARD, scroll=True)

    def get_canvas_rect(self) -> dict[str, int]:
        el = self.scroll_to_tag(self.CANVAS)
        return el.rect

    def tap_canvas_center(self) -> None:
        el = self.scroll_to_tag(self.CANVAS)
        r = el.rect
        cx = int(r["x"] + r["width"] * 0.55)
        cy = int(r["y"] + r["height"] * 0.45)
        try:
            self.driver.execute_script("mobile: clickGesture", {"x": cx, "y": cy})
        except WebDriverException:
            el.click()

    def export_local_pdf_preview(self) -> str:
        self.tap_tag(self.LOCAL_PDF_BTN, scroll=True)
        el = self.wait_tag(self.PDF_STATUS, timeout=20)
        return self.read_element_text(el)
