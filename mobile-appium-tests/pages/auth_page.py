"""Page Object for AuthScreen (Sign In, Sign Up, Google Auth, Forgot Password, Guest Mode)."""

from __future__ import annotations
from pages.base_page import BasePage


class AuthPage(BasePage):
    GOOGLE_BTN = "auth_google_btn"
    FIREBASE_NOTICE = "auth_firebase_notice"
    NAME_FIELD = "auth_name_field"
    INSTITUTION_FIELD = "auth_institution_field"
    EMAIL_FIELD = "auth_email_field"
    PASSWORD_FIELD = "auth_password_field"
    ERROR_TEXT = "auth_error_text"
    MESSAGE_TEXT = "auth_message_text"
    SUBMIT_BTN = "auth_submit_btn"
    FORGOT_BTN = "auth_forgot_btn"
    RESET_BTN = "auth_reset_btn"
    GUEST_BTN = "auth_guest_btn"
    TOGGLE_MODE_BTN = "auth_toggle_mode_btn"

    def is_displayed(self, timeout: float | None = None) -> bool:
        return self.wait_tag(self.GUEST_BTN, timeout=timeout) is not None

    def ensure_login_mode(self) -> None:
        self.is_displayed()
        if self.tag_exists_now(self.NAME_FIELD):
            self.tap_tag(self.TOGGLE_MODE_BTN)
            self.wait_until_gone(self.by_tag(self.NAME_FIELD))

    def ensure_register_mode(self) -> None:
        self.is_displayed()
        if not self.tag_exists_now(self.NAME_FIELD):
            self.tap_tag(self.TOGGLE_MODE_BTN)
            self.wait_tag(self.NAME_FIELD)

    def enter_guest_mode(self) -> None:
        self.tap_tag(self.GUEST_BTN)
        self.wait_tag("dash_header")

    def toggle_forgot_password(self) -> None:
        self.ensure_login_mode()
        self.tap_tag(self.FORGOT_BTN)
        self.wait_tag(self.RESET_BTN)

    def trigger_password_reset(self, email: str = "") -> str:
        self.toggle_forgot_password()
        self.type_in_tag(self.EMAIL_FIELD, email)
        self.tap_tag(self.RESET_BTN)
        if self.exists_now(self.by_tag(self.ERROR_TEXT)) or self.wait_until_text_present(self.ERROR_TEXT, timeout=5):
            return self.get_text_by_tag(self.ERROR_TEXT, scroll=False)
        return self.get_text_by_tag(self.MESSAGE_TEXT, scroll=False)

    def wait_until_text_present(self, tag: str, timeout: float = 5.0) -> bool:
        try:
            self.wait_tag(tag, timeout=timeout)
            return True
        except Exception:
            return False

    def submit_credentials(self, email: str, password: str) -> None:
        self.type_in_tag(self.EMAIL_FIELD, email)
        self.type_in_tag(self.PASSWORD_FIELD, password)
        self.tap_tag(self.SUBMIT_BTN)
