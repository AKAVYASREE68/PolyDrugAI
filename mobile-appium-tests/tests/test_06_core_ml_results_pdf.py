"""Suite 06: Core Live ML Prediction, Curve Rendering, PDF Export & History CRUD Tests (10 tests)."""

from __future__ import annotations
import re
import pytest


pytestmark = [pytest.mark.ml_core]
CAT = "6. Core ML, Results & PDF"


def test_043_live_medium_preset_prediction_displays_results_and_metrics(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-043",
        CAT,
        "Execute real /api/predict inference with Medium preset (#107) and verify Results telemetry",
        "Results screen opens showing LightGBM Release Trajectory, MAE 0.129, RMSE 0.201, and % points",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Medium")
    pred.run_prediction_expect_results()
    res = pages["res"]
    card_txt = res.get_chart_card_text()
    assert "LightGBM Release Trajectory" in card_txt
    assert "0.129" in card_txt
    assert "0.201" in card_txt
    assert "%" in card_txt
    case_meta.actual = "Live /api/predict returned LightGBM trajectory with verified MAE=0.129, RMSE=0.201."


def test_044_unsorted_time_points_render_ascending_in_results(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-044",
        CAT,
        "Verify unsorted valid time points ('45, 2, 14, 7') sort chronologically in inference output",
        "Results rows appear in ascending chronological order: Day 2.00 < 7.00 < 14.00 < 45.00",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Medium")
    pred.set_time_points("45, 2, 14, 7")
    pred.run_prediction_expect_results()
    card_txt = pages["res"].get_chart_card_text()
    i2 = card_txt.find("Day 2.00")
    i7 = card_txt.find("Day 7.00")
    i14 = card_txt.find("Day 14.00")
    i45 = card_txt.find("Day 45.00")
    assert -1 not in (i2, i7, i14, i45) and i2 < i7 < i14 < i45, f"Order mismatch in: {card_txt}"
    case_meta.actual = "Unsorted time inputs sorted ascending: 2.00d -> 7.00d -> 14.00d -> 45.00d."


def test_045_release_curve_canvas_geometry_and_tap_crosshair(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-045",
        CAT,
        "Verify ReleaseCurveCanvas renders with valid bounds and interactive tap crosshair updates banner",
        "Canvas width/height > 200px and tap displays 'Day ... -> LightGBM: ...'",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Medium")
    pred.run_prediction_expect_results()
    res = pages["res"]
    rect = res.get_canvas_rect()
    assert rect["width"] > 200 and rect["height"] > 200
    res.tap_canvas_center()
    assert res.wait_for_text("-> LightGBM:", timeout=6, scroll=True) is not None
    case_meta.actual = f"Canvas ({rect['width']}x{rect['height']}px) responded to tap crosshair cleanly."


def test_046_toggle_raw_vs_clipped_curve_mode(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-046",
        CAT,
        "Verify switching Clipped [0-1] vs Raw Model Output preserves prediction table and updates tap readout",
        "Raw tap readout displays 'raw' units while Clipped displays '%' cumulative release",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Fast")
    pred.run_prediction_expect_results()
    res = pages["res"]
    res.select_raw_mode()
    res.tap_canvas_center()
    assert res.wait_for_text("raw", timeout=6, scroll=True) is not None
    res.select_clipped_mode()
    res.tap_canvas_center()
    assert res.wait_for_text("%", timeout=6, scroll=True) is not None
    case_meta.actual = "Clipped (%) and Raw Model Output modes toggled and inspected cleanly."


def test_047_scientific_ordering_slow_vs_fast_preset_release(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-047",
        CAT,
        "Verify Slow preset (#264) yields lower early-day cumulative release than Fast preset (#142) at Day 7",
        "Fast Day 7.00 % release is strictly higher than Slow Day 7.00 % release",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Slow")
    pred.set_time_points("7, 28")
    pred.run_prediction_expect_results()
    slow_txt = pages["res"].get_chart_card_text()
    m_slow = re.search(r"Day 7\.00.*?(\d+\.\d+)%", slow_txt)
    assert m_slow, f"Could not extract Slow Day 7 % from: {slow_txt}"
    slow_day7 = float(m_slow.group(1))

    pred.go_predict()
    pred.select_preset("Fast")
    pred.set_time_points("7, 28")
    pred.run_prediction_expect_results()
    fast_txt = pages["res"].get_chart_card_text()
    m_fast = re.search(r"Day 7\.00.*?(\d+\.\d+)%", fast_txt)
    assert m_fast, f"Could not extract Fast Day 7 % from: {fast_txt}"
    fast_day7 = float(m_fast.group(1))

    assert fast_day7 > slow_day7, f"Expected Fast ({fast_day7}%) > Slow ({slow_day7}%) at Day 7"
    case_meta.actual = f"Scientific kinetic ordering verified at Day 7: Slow={slow_day7}% < Fast={fast_day7}%."


def test_048_fast_preset_shows_warnings_or_valid_curve(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-048",
        CAT,
        "Verify Results displays Scientific Applicability Notices when warnings are emitted by Flask API",
        "Results renders valid trajectory plus Scientific Applicability Notices card if warnings present",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Fast")
    pred.set_time_points("2, 7, 14, 90")  # 90d exceeds 75d spline upper bound -> triggers applicability notice!
    pred.run_prediction_expect_results()
    res = pages["res"]
    warn_el = res.scroll_to_tag(res.WARNINGS_CARD, max_swipes=6)
    warn_txt = res.read_element_text(warn_el)
    assert "Scientific Applicability Notices" in warn_txt
    case_meta.actual = f"Applicability warning surfaced cleanly for 90d extrapolation: {warn_txt[:140]}"


def test_049_dashboard_updates_latest_trajectory_and_decrements_quota(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-049",
        CAT,
        "Verify Dashboard shows Latest Trajectory card and decrements Quota Left after prediction",
        "Quota Left remaining count decreases by 1 and dash_latest_card appears on Dashboard",
    )
    before = ensure_guest_dashboard.parse_quota_remaining()
    assert before is not None
    ensure_guest_dashboard.launch_wizard()
    pages["pred"].select_preset("Medium")
    pages["pred"].run_prediction_expect_results()
    ensure_guest_dashboard.go_dashboard()
    assert ensure_guest_dashboard.scroll_to_tag(ensure_guest_dashboard.LATEST_CARD) is not None
    after = ensure_guest_dashboard.parse_quota_remaining()
    assert after is not None and after[0] == before[0] - 1, f"Quota before={before}, after={after}"
    case_meta.actual = f"dash_latest_card rendered; quota decremented cleanly from {before[0]}/{before[1]} -> {after[0]}/{after[1]}."


def test_050_guest_locks_cloud_pdf_upload_and_preset_comparison(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-050",
        CAT,
        "Verify Guest Explorer disables Supabase PDF cloud upload and Preset Comparison actions",
        "res_upload_pdf_btn and res_compare_btn both have enabled=false with sign-in hint",
    )
    ensure_guest_dashboard.launch_wizard()
    pages["pred"].select_preset("Medium")
    pages["pred"].run_prediction_expect_results()
    res = pages["res"]
    assert not res.is_enabled(res.UPLOAD_PDF_BTN)
    assert res.wait_for_text("Sign in with a Free Researcher account", scroll=True) is not None
    res.open_compare_tab()
    assert not res.is_enabled(res.COMPARE_BTN)
    case_meta.actual = "Cloud PDF upload & multi-preset compare buttons disabled safely in Guest mode."


def test_051_export_local_pdf_preview_via_fileprovider(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-051",
        CAT,
        "Verify Export Local PDF Preview writes non-empty PDF file and exposes FileProvider status",
        "res_pdf_status displays 'Local FileProvider PDF ready: ... .pdf (... KB)'",
    )
    ensure_guest_dashboard.launch_wizard()
    pages["pred"].select_preset("Medium")
    pages["pred"].run_prediction_expect_results()
    status_txt = pages["res"].export_local_pdf_preview()
    assert ".pdf" in status_txt.lower() and ("fileprovider" in status_txt.lower() or "generated" in status_txt.lower())
    case_meta.actual = f"Local PDF generated via PdfDocument + FileProvider: {status_txt}"


def test_052_prediction_history_create_open_and_delete(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-052",
        CAT,
        "Verify live prediction records into History, tapping reopens Results, and Delete removes record",
        "History count increments 0 -> 1, click opens Results trajectory, Delete restores 0",
    )
    ensure_guest_dashboard.go_history()
    hist = pages["hist"]
    initial_count = hist.parse_history_count()

    hist.go_predict()
    pred = pages["pred"]
    pred.select_preset("Medium")
    pred.set_run_title("POM History Check")
    pred.run_prediction_expect_results()

    hist.go_history()
    after_add = hist.parse_history_count()
    assert after_add == initial_count + 1, f"Expected {initial_count + 1}, got {after_add}"
    assert "POM History Check" in hist.get_history_card_text()

    # Open saved history item -> Results tab
    hist.tap(hist.by_text_contains("POM History Check"), scroll=True)
    assert pages["res"].is_displayed(timeout=10)
    assert "LightGBM Release Trajectory" in pages["res"].get_chart_card_text()

    # Delete history item -> count returns
    hist.go_history()
    hist.delete_history_record_by_title("POM History Check")
    assert hist.wait_until_gone(hist.by_text_contains("POM History Check"), timeout=8.0)
    assert hist.parse_history_count() == initial_count
    case_meta.actual = f"History CRUD verified: count {initial_count} -> {after_add} -> opened -> deleted -> {initial_count}."
