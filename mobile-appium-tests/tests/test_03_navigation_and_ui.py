"""Suite 03: Navigation, Screen Transitions, Back Stack & Empty State Tests (8 tests)."""

from __future__ import annotations
import pytest


pytestmark = [pytest.mark.navigation]
CAT = "3. Navigation & UI"


def test_017_bottom_navigation_tabs_render_and_hide_on_auth(ensure_auth, pages, case_meta):
    case_meta.set(
        "TC-MOB-017",
        CAT,
        "Verify bottom navigation bar is hidden on AuthScreen and renders 4 tabs on Dashboard",
        "0 nav tabs on AuthScreen; Home, Predict, Results, History visible after Guest entry",
    )
    assert not ensure_auth.tag_exists_now(ensure_auth.NAV_DASHBOARD)
    ensure_auth.enter_guest_mode()
    dash = pages["dash"]
    for tab_tag in (dash.NAV_DASHBOARD, dash.NAV_PREDICT, dash.NAV_RESULTS, dash.NAV_HISTORY):
        assert dash.wait_tag(tab_tag) is not None
    case_meta.actual = "Bottom bar hidden on Auth and all 4 tabs visible in workspace."


def test_018_full_bottom_nav_round_trip(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-018",
        CAT,
        "Verify seamless transitions Home -> Predict -> Results -> History -> Home",
        "Every route renders its root header cleanly",
    )
    d = ensure_guest_dashboard
    d.go_predict()
    assert pages["pred"].is_displayed()
    d.go_results()
    assert pages["res"].is_displayed()
    d.go_history()
    assert pages["hist"].is_displayed()
    d.go_dashboard()
    assert d.is_displayed()
    case_meta.actual = "Completed full 4-tab navigation round-trip cleanly."


def test_019_dashboard_launch_wizard_cta_navigates_predict(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-019",
        CAT,
        "Verify Dashboard 'Launch Formulation Wizard' gradient CTA opens PredictionScreen",
        "PredictionScreen wizard heading and run button become visible",
    )
    ensure_guest_dashboard.launch_wizard()
    assert pages["pred"].is_displayed()
    case_meta.actual = "dash_launch_wizard_btn navigated directly to PredictionScreen."


def test_020_dashboard_header_signin_navigates_to_auth(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-020",
        CAT,
        "Verify Dashboard top-right Sign In button for Guest navigates back to AuthScreen",
        "AuthScreen opens cleanly without error",
    )
    ensure_guest_dashboard.tap_header_sign_in()
    assert pages["auth"].is_displayed()
    case_meta.actual = "dash_signin_btn navigated cleanly to AuthScreen."


def test_021_hardware_back_from_predict_returns_dashboard(ensure_guest_dashboard, appium_driver, case_meta):
    case_meta.set(
        "TC-MOB-021",
        CAT,
        "Verify Android system Back key from Predict returns to Dashboard rather than exiting app",
        "Current package stays com.polydrugai.app and Dashboard header displays",
    )
    ensure_guest_dashboard.launch_wizard()
    appium_driver.press_keycode(4)  # KEYCODE_BACK
    assert ensure_guest_dashboard.is_displayed(timeout=10)
    case_meta.actual = "Android Back navigated cleanly from Predict back to Dashboard."


def test_022_results_segmented_tabs_switch_cleanly(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-022",
        CAT,
        "Verify Results & Curves switches between Release Profile and Preset Comparison tabs",
        "Compare button visible on compare tab; profile content restored on profile tab",
    )
    ensure_guest_dashboard.go_results()
    res = pages["res"]
    res.open_compare_tab()
    assert res.wait_tag(res.COMPARE_BTN) is not None
    res.open_profile_tab()
    assert res.wait_tag(res.TAB_PROFILE) is not None
    case_meta.actual = "Switched cleanly between res_tab_compare and res_tab_profile."


def test_023_results_empty_state_before_prediction(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-023",
        CAT,
        "Verify Results screen shows informative empty-state guidance prior to first prediction",
        "Empty card instructs user to run inference from Predict tab",
    )
    ensure_guest_dashboard.go_results()
    res = pages["res"]
    txt = res.get_text_by_tag(res.EMPTY_CARD, scroll=True)
    assert "No prediction executed yet" in txt
    case_meta.actual = f"Empty state card rendered: {txt}"


def test_024_catalog_use_action_navigates_to_predict(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-024",
        CAT,
        "Verify tapping a reference PLGA polymer item in Catalog applies grade and opens Predict",
        "Navigates directly to PredictionScreen with wizard visible",
    )
    ensure_guest_dashboard.go_history()
    hist = pages["hist"]
    hist.search_catalog("75:25")
    hist.tap_first_polymer_item()
    assert pages["pred"].is_displayed(timeout=10)
    assert pages["pred"].wait_for_text("PLGA 75:25", scroll=True) is not None
    case_meta.actual = "Selected 75:25 polymer from Catalog -> opened Predict with PLGA 75:25 applied."
