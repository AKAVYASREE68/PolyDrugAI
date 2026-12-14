"""Suite 02: Authentication, Registration, Validation, Sign Out & Session Tests (10 tests)."""

from __future__ import annotations
import pytest


pytestmark = [pytest.mark.auth]
CAT = "2. Auth & Session"


def test_007_login_controls_render(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-007",
        CAT,
        "Verify Researcher Sign In heading, Google button, Email/Password fields, and Guest CTA render",
        "All primary authentication fields and buttons are present",
    )
    assert ensure_auth.wait_for_text("Researcher Sign In") is not None
    for tag in (
        ensure_auth.GOOGLE_BTN,
        ensure_auth.EMAIL_FIELD,
        ensure_auth.PASSWORD_FIELD,
        ensure_auth.SUBMIT_BTN,
        ensure_auth.GUEST_BTN,
        ensure_auth.TOGGLE_MODE_BTN,
    ):
        assert ensure_auth.scroll_to_tag(tag) is not None
    case_meta.actual = "All Researcher Sign In controls and Guest Explorer CTA verified."


def test_008_password_field_is_masked(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-008",
        CAT,
        "Verify Password input masks entered characters (android attribute password=true)",
        "Password EditText exposes password=true security attribute",
    )
    el = ensure_auth.scroll_to_tag(ensure_auth.PASSWORD_FIELD)
    assert str(el.get_attribute("password")).lower() == "true"
    case_meta.actual = "auth_password_field attribute password=true verified."


def test_009_google_signin_config_guard(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-009",
        CAT,
        "Verify Google Sign-In button respects Firebase google-services.json configuration state",
        "Button disabled with Firebase Config Pending notice if unconfigured, or enabled if configured",
    )
    enabled = ensure_auth.is_enabled(ensure_auth.GOOGLE_BTN)
    has_notice = ensure_auth.tag_exists_now(ensure_auth.FIREBASE_NOTICE)
    if has_notice:
        assert not enabled, "Expected Google Sign-In disabled when google-services.json is absent."
        case_meta.actual = "Firebase Config Pending notice displayed; auth_google_btn cleanly disabled."
    else:
        assert enabled, "Expected Google Sign-In enabled when Firebase is configured."
        case_meta.actual = "Firebase configured; auth_google_btn is enabled."


def test_010_toggle_signup_exposes_researcher_fields(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-010",
        CAT,
        "Verify tapping Sign Up toggle reveals Full Name and Institution / Lab fields",
        "Heading changes to Create Researcher Account and Name/Institution fields render",
    )
    ensure_auth.ensure_register_mode()
    assert ensure_auth.scroll_to_tag(ensure_auth.NAME_FIELD) is not None
    assert ensure_auth.scroll_to_tag(ensure_auth.INSTITUTION_FIELD) is not None
    assert ensure_auth.wait_for_text("Create Researcher Account") is not None
    case_meta.actual = "Sign Up mode revealed auth_name_field & auth_institution_field cleanly."


def test_011_toggle_back_to_signin_hides_signup_fields(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-011",
        CAT,
        "Verify toggling from Sign Up back to Sign In hides Full Name and Institution fields",
        "Registration-only fields disappear and Researcher Sign In is restored",
    )
    ensure_auth.ensure_register_mode()
    ensure_auth.ensure_login_mode()
    assert not ensure_auth.tag_exists_now(ensure_auth.NAME_FIELD)
    assert not ensure_auth.tag_exists_now(ensure_auth.INSTITUTION_FIELD)
    assert ensure_auth.wait_for_text("Researcher Sign In") is not None
    case_meta.actual = "Sign In mode restored; Sign Up-only fields hidden."


def test_012_forgot_password_empty_email_validation(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-012",
        CAT,
        "Verify Forgot Password reveals reset option and validates empty email input",
        "Inline error message prompts for email without crashing app",
    )
    msg = ensure_auth.trigger_password_reset(email="")
    assert "email" in msg.lower() or "firebase" in msg.lower()
    case_meta.actual = f"Displayed reset validation notice: {msg}"


def test_013_empty_login_submission_shows_safe_error(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-013",
        CAT,
        "Verify submitting Sign In with blank email/password shows safe inline error without crash",
        "User remains on AuthScreen and inline auth_error_text renders",
    )
    ensure_auth.submit_credentials("", "")
    err_el = ensure_auth.scroll_to_tag(ensure_auth.ERROR_TEXT, max_swipes=3)
    msg = ensure_auth.read_element_text(err_el)
    assert len(msg) > 0
    assert ensure_auth.tag_exists_now(ensure_auth.GUEST_BTN)
    case_meta.actual = f"Safe auth error displayed: {msg}"


def test_014_malformed_login_submission_stays_on_auth(ensure_auth, case_meta):
    case_meta.set(
        "TC-MOB-014",
        CAT,
        "Verify malformed email & short password Sign In attempt displays readable error and blocks entry",
        "Auth fails safely, inline error displays, Dashboard not entered",
    )
    ensure_auth.submit_credentials("not-an-email", "123")
    err_el = ensure_auth.scroll_to_tag(ensure_auth.ERROR_TEXT, max_swipes=3)
    msg = ensure_auth.read_element_text(err_el)
    assert len(msg) > 0
    assert not ensure_auth.tag_exists_now("dash_header")
    case_meta.actual = f"Invalid credentials blocked cleanly: {msg}"


def test_015_guest_explorer_enters_dashboard(ensure_auth, pages, case_meta):
    case_meta.set(
        "TC-MOB-015",
        CAT,
        "Verify Explore as Guest CTA transitions cleanly into Dashboard with GUEST tier context",
        "Dashboard header visible and Guest CTA hidden",
    )
    ensure_auth.enter_guest_mode()
    dash = pages["dash"]
    assert dash.is_displayed()
    assert ensure_auth.wait_for_text("GUEST") is not None
    case_meta.actual = "Entered Dashboard in Guest Explorer session (GUEST tier rendered)."


def test_016_signout_from_history_clears_session_and_returns_auth(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-016",
        CAT,
        "Verify Sign In / Exit Guest action on History/Settings returns cleanly to AuthScreen",
        "Bottom nav hidden and AuthScreen Guest CTA visible again",
    )
    ensure_guest_dashboard.go_history()
    hist = pages["hist"]
    hist.sign_out_to_auth()
    assert pages["auth"].is_displayed()
    assert not ensure_guest_dashboard.tag_exists_now(ensure_guest_dashboard.NAV_DASHBOARD)
    case_meta.actual = "Exited Guest session back to AuthScreen and cleared workspace back stack."
