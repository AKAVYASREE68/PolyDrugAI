"""Suite 05: Formulation Presets, Model Tier Locks, Expandable Forms & Validation Tests (10 tests)."""

from __future__ import annotations
import pytest


pytestmark = [pytest.mark.validation]
CAT = "5. Validation & Presets"


def test_033_wizard_displays_guest_notice_and_ablation_domain(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-033",
        CAT,
        "Verify Prediction Wizard renders Ablation C subtitle, Guest notice, and 3 quick presets",
        "Guest Explorer notice, Time > 1.0 day label, and Fast/Medium/Slow buttons render",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    notice_txt = pred.get_text_by_tag(pred.GUEST_NOTICE, scroll=True)
    assert "Guest Explorer Mode" in notice_txt
    assert pred.wait_for_text("Time > 1.0 day", scroll=True) is not None
    for p in ("Fast", "Medium", "Slow"):
        assert pred.scroll_to_tag(f"pred_preset_{p}") is not None
    case_meta.actual = "Guest notice, Ablation C domain label, and all 3 presets rendered."


def test_034_guest_locks_primary_model_to_lightgbm_only(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-034",
        CAT,
        "Verify Guest Explorer enables LightGBM chip and disables the remaining 6 models",
        "pred_model_LightGBM enabled=true; all other 6 chips enabled=false",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    assert pred.is_model_enabled("LightGBM")
    disabled_others: list[str] = []
    for m in pred.MODEL_NAMES:
        if m != "LightGBM":
            assert not pred.is_model_enabled(m), f"Guest should disable model chip {m}"
            disabled_others.append(m)
    case_meta.actual = f"LightGBM enabled; 6 guest-restricted chips disabled ({', '.join(disabled_others)})."


def test_035_fast_preset_populates_formulation(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-035",
        CAT,
        "Verify selecting Fast preset (#142) updates Run Title and suggested Time Points",
        "Run Title contains 'Fast Preset (#142)'",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Fast")
    title = pred.get_text_by_tag(pred.TITLE_FIELD, scroll=True)
    assert "Fast Preset (#142)" in title
    case_meta.actual = f"Fast preset populated Run Title: {title}"


def test_036_medium_preset_populates_formulation(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-036",
        CAT,
        "Verify selecting Medium preset (#107) updates Run Title and PLGA properties",
        "Run Title contains 'Medium Preset (#107)'",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Medium")
    title = pred.get_text_by_tag(pred.TITLE_FIELD, scroll=True)
    assert "Medium Preset (#107)" in title
    case_meta.actual = f"Medium preset populated Run Title: {title}"


def test_037_slow_preset_updates_polymer_stoichiometry(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-037",
        CAT,
        "Verify selecting Slow preset (#264) updates Run Title and PLGA section stoichiometry",
        "Run Title contains 'Slow Preset (#264)' and PLGA stoichiometry header renders",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.select_preset("Slow")
    title = pred.get_text_by_tag(pred.TITLE_FIELD, scroll=True)
    poly_hdr = pred.get_text_by_tag(pred.SECTION_POLYMER, scroll=True)
    assert "Slow Preset (#264)" in title
    assert "Stoichiometry: PLGA" in poly_hdr
    case_meta.actual = f"Title={title} | Polymer header={poly_hdr}"


def test_038_expandable_formulation_section_toggles_open_and_closed(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-038",
        CAT,
        "Verify collapsed '3. Formulation Parameters' accordion expands and collapses cleanly",
        "Particle Size field appears on expand and hides again on collapse",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    assert not pred.tag_exists_now("pred_num_particle_size")
    pred.toggle_formulation_section()
    assert pred.scroll_to_tag("pred_num_particle_size") is not None
    pred.toggle_formulation_section()
    assert pred.wait_until_gone(pred.by_tag("pred_num_particle_size"), timeout=6.0)
    case_meta.actual = "Formulation Parameters accordion toggled open and closed cleanly."


def test_039_reject_sub_one_day_time_points(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-039",
        CAT,
        "Verify Ablation C rejects time points < 1.0 day (0.5, 7, 14)",
        "Prediction blocks client-side with 'Ablation C requires Time > 1.0 day' error",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.set_time_points("0.5, 7, 14")
    err = pred.run_prediction_expect_error()
    assert "Time > 1.0 day" in err
    case_meta.actual = f"Rejected <=1.0 day time point with: {err}"


def test_040_reject_exact_boundary_time_one_day(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-040",
        CAT,
        "Verify strict boundary Time = 1.0 day (1.0, 7) is rejected by Ablation C constraint",
        "Inline error requires strictly > 1.0 day and stays on PredictionScreen",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.set_time_points("1.0, 7")
    err = pred.run_prediction_expect_error()
    assert "Time > 1.0 day" in err
    assert pred.is_displayed()
    case_meta.actual = f"Strict boundary 1.0d rejected: {err}"


def test_041_reject_empty_time_points_input(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-041",
        CAT,
        "Verify blank/whitespace Time Points input (' , ') is rejected before API call",
        "Inline error instructs providing at least one time point strictly > 1.0 day",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.set_time_points(" , ")
    err = pred.run_prediction_expect_error()
    assert "at least one time point" in err.lower() or "1.0" in err
    case_meta.actual = f"Empty time input rejected cleanly: {err}"


def test_042_reject_non_finite_and_malformed_time_points(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-042",
        CAT,
        "Verify NaN, Infinity, and alphabetic tokens in Time Points ('2, NaN, Infinity, abc') are rejected",
        "Validation error reports invalid time value without crashing or hitting API",
    )
    ensure_guest_dashboard.launch_wizard()
    pred = pages["pred"]
    pred.set_time_points("2, NaN, Infinity, abc")
    err = pred.run_prediction_expect_error()
    assert "Invalid time value" in err
    case_meta.actual = f"Non-finite time input rejected: {err}"
