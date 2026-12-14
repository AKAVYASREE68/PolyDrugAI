"""Page Object for DashboardScreen (KPIs, Hold-out Metrics, Quick Presets, Latest Curve)."""

from __future__ import annotations
from pages.base_page import BasePage


class DashboardPage(BasePage):
    HEADER = "dash_header"
    SIGNIN_BTN = "dash_signin_btn"
    ERROR_CARD = "dash_error_card"
    MODELS_KPI = "dash_models_kpi"
    QUOTA_KPI = "dash_quota_kpi"
    DATASET_KPI = "dash_dataset_kpi"
    LATEST_CARD = "dash_latest_card"
    LAUNCH_WIZARD_BTN = "dash_launch_wizard_btn"
    COMPARE_BTN = "dash_compare_btn"

    ALL_MODELS = [
        "LightGBM",
        "RandomForest",
        "CatBoost",
        "XGBoost",
        "DecisionTree",
        "NeuralNetwork",
        "LogisticRegression_TTR",
    ]

    def is_displayed(self, timeout: float | None = None) -> bool:
        return self.wait_tag(self.HEADER, timeout=timeout) is not None

    def get_models_kpi_text(self) -> str:
        return self.get_text_by_tag(self.MODELS_KPI, scroll=True)

    def get_quota_kpi_text(self) -> str:
        return self.get_text_by_tag(self.QUOTA_KPI, scroll=True)

    def get_dataset_kpi_text(self) -> str:
        return self.get_text_by_tag(self.DATASET_KPI, scroll=True)

    def parse_quota_remaining(self) -> tuple[int, int] | None:
        raw = self.get_quota_kpi_text()
        for token in raw.split():
            if "/" in token:
                left, right = token.split("/", 1)
                if left.isdigit() and right.isdigit():
                    return int(left), int(right)
        return None

    def launch_wizard(self) -> None:
        self.tap_tag(self.LAUNCH_WIZARD_BTN, scroll=True)
        self.wait_tag("pred_run_btn")

    def tap_quick_preset(self, preset_name: str) -> None:
        self.tap_tag(f"dash_preset_{preset_name}", scroll=True)
        self.wait_tag("pred_run_btn")

    def tap_header_sign_in(self) -> None:
        self.tap_tag(self.SIGNIN_BTN, scroll=False)
        self.wait_tag("auth_guest_btn")

    def get_model_row_text(self, model_name: str) -> str:
        return self.get_text_by_tag(f"dash_model_row_{model_name}", scroll=True)
