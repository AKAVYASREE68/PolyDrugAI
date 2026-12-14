"""Page Object for PredictionScreen (Presets, Model Chips, Descriptors, Validation, Inference)."""

from __future__ import annotations
from pages.base_page import BasePage


class PredictionPage(BasePage):
    GUEST_NOTICE = "pred_guest_notice"
    TITLE_FIELD = "pred_title_field"
    SECTION_DRUG = "pred_section_drug"
    SECTION_POLYMER = "pred_section_polymer"
    SECTION_FORMULATION = "pred_section_formulation"
    SECTION_KINETICS = "pred_section_kinetics"
    TIME_POINTS_FIELD = "pred_time_points_field"
    ERROR_TEXT = "pred_error_text"
    RUN_BTN = "pred_run_btn"

    MODEL_NAMES = [
        "LightGBM",
        "RandomForest",
        "CatBoost",
        "XGBoost",
        "DecisionTree",
        "NeuralNetwork",
        "LogisticRegression_TTR",
    ]

    def is_displayed(self, timeout: float | None = None) -> bool:
        return self.wait_tag(self.RUN_BTN, timeout=timeout) is not None

    def select_preset(self, preset_name: str) -> None:
        self.scroll_to_top(steps=4)
        self.tap_tag(f"pred_preset_{preset_name}", scroll=True)

    def is_model_enabled(self, model_name: str) -> bool:
        return self.is_enabled(f"pred_model_{model_name}", scroll=True)

    def toggle_formulation_section(self) -> None:
        self.tap_tag(self.SECTION_FORMULATION, scroll=True)

    def set_run_title(self, title: str) -> None:
        self.type_in_tag(self.TITLE_FIELD, title, clear_first=True, scroll=True)

    def set_time_points(self, time_points_csv: str) -> None:
        self.type_in_tag(self.TIME_POINTS_FIELD, time_points_csv, clear_first=True, scroll=True)

    def run_prediction_expect_results(self, timeout: float = 35.0) -> None:
        self.tap_tag(self.RUN_BTN, scroll=True)
        self.wait_tag("res_tab_profile", timeout=timeout)

    def run_prediction_expect_error(self, timeout: float = 15.0) -> str:
        self.tap_tag(self.RUN_BTN, scroll=True)
        el = self.scroll_to_tag(self.ERROR_TEXT, max_swipes=3)
        return self.read_element_text(el)
