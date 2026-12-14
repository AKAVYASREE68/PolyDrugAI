"""Suite 04: Dashboard Telemetry, Model Card, Quick Presets & Catalog Search Tests (8 tests)."""

from __future__ import annotations
import pytest


pytestmark = [pytest.mark.smoke]
CAT = "4. Dashboard & Catalog"


def test_025_dashboard_kpis_reflect_live_backend(ensure_guest_dashboard, case_meta):
    case_meta.set(
        "TC-MOB-025",
        CAT,
        "Verify Dashboard KPIs load real backend counts: 7/7 ML models, daily quota, PLGA formulations",
        "Models KPI=7/7, Quota parses cleanly, Dataset formulations > 100",
    )
    models_txt = ensure_guest_dashboard.get_models_kpi_text()
    quota_pair = ensure_guest_dashboard.parse_quota_remaining()
    ds_txt = ensure_guest_dashboard.get_dataset_kpi_text()
    assert "7/7" in models_txt, f"Unexpected Models KPI: {models_txt}"
    assert quota_pair is not None and quota_pair[1] > 0, f"Unexpected Quota KPI: {quota_pair}"
    digits = [int(t) for t in ds_txt.split() if t.isdigit()]
    assert any(n >= 150 for n in digits), f"Unexpected Dataset KPI: {ds_txt}"
    case_meta.actual = f"Models={models_txt} | Quota={quota_pair} | Dataset={ds_txt}"


def test_026_dashboard_holdout_metrics_all_7_models(ensure_guest_dashboard, case_meta):
    case_meta.set(
        "TC-MOB-026",
        CAT,
        "Verify MODEL_CARD.md Hold-Out Metrics displays all 7 models with MAE & RMSE",
        "All 7 model rows exist with numeric MAE & RMSE strings",
    )
    loaded_rows: list[str] = []
    for name in ensure_guest_dashboard.ALL_MODELS:
        row_txt = ensure_guest_dashboard.get_model_row_text(name)
        assert "MAE" in row_txt and "RMSE" in row_txt
        loaded_rows.append(name)
    case_meta.actual = f"Verified MAE & RMSE rows for all 7 models: {', '.join(loaded_rows)}"


def test_027_dashboard_quick_presets_listed(ensure_guest_dashboard, case_meta):
    case_meta.set(
        "TC-MOB-027",
        CAT,
        "Verify Fast, Medium (#107), and Slow (#264) Quick Release Presets render on Dashboard",
        "All 3 preset buttons visible with formulation index labels",
    )
    for preset in ("Fast", "Medium", "Slow"):
        el = ensure_guest_dashboard.scroll_to_tag(f"dash_preset_{preset}")
        txt = ensure_guest_dashboard.read_element_text(el)
        assert preset in txt and "#" in txt
    case_meta.actual = "Fast, Medium, and Slow Quick Release Presets rendered on Dashboard."


def test_028_dashboard_quick_preset_prefills_wizard(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-028",
        CAT,
        "Verify tapping Slow Quick Preset on Dashboard pre-fills Run Title on PredictionScreen",
        "Wizard opens with Run Title containing 'Slow Preset'",
    )
    ensure_guest_dashboard.tap_quick_preset("Slow")
    pred = pages["pred"]
    title_txt = pred.get_text_by_tag(pred.TITLE_FIELD, scroll=True)
    assert "Slow Preset" in title_txt
    case_meta.actual = f"Quick preset prefilled Run Title: {title_txt}"


def test_029_catalog_displays_reference_drugs_and_polymers(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-029",
        CAT,
        "Verify PLGA Catalog lists non-zero Reference Drugs and Reference PLGA Grades",
        "Drug & Polymer counts show non-zero totals from standardized_df.pkl",
    )
    ensure_guest_dashboard.go_history()
    hist = pages["hist"]
    drugs_lbl = hist.get_drug_count_label()
    poly_lbl = hist.get_polymer_count_label()
    assert "Reference Drugs" in drugs_lbl and "shown of 0)" not in drugs_lbl
    assert "Reference PLGA Grades" in poly_lbl and "shown of 0)" not in poly_lbl
    case_meta.actual = f"{drugs_lbl} | {poly_lbl}"


def test_030_catalog_search_filters_plga_75_25(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-030",
        CAT,
        "Verify Catalog search '75:25' narrows Reference PLGA Grades dynamically",
        "Matching 75:25 PLGA grade rows > 0 and <= 12 shown",
    )
    ensure_guest_dashboard.go_history()
    hist = pages["hist"]
    hist.search_catalog("75:25")
    poly_lbl = hist.get_polymer_count_label()
    assert "(0 shown" not in poly_lbl
    assert hist.wait_for_text("75:25", scroll=True) is not None
    case_meta.actual = f"Filter '75:25' matched cleanly: {poly_lbl}"


def test_031_catalog_search_filters_reference_drug(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-031",
        CAT,
        "Verify Catalog search 'Compound #1 ' filters Reference Drugs cleanly to matching entry",
        "Reference Drugs narrows down to 1 match while Reference PLGA Grades shrinks to 0",
    )
    ensure_guest_dashboard.go_history()
    hist = pages["hist"]
    hist.search_catalog("Compound #1 ")
    drugs_lbl = hist.get_drug_count_label()
    poly_lbl = hist.get_polymer_count_label()
    assert "(1 shown" in drugs_lbl, f"Expected exact match for Compound #1, got: {drugs_lbl}"
    assert "(0 shown" in poly_lbl, f"Expected 0 polymer matches for Compound query, got: {poly_lbl}"
    case_meta.actual = f"Catalog filter 'Compound #1 ': {drugs_lbl} | {poly_lbl}"


def test_032_catalog_nonexistent_query_shows_zero_and_recovers_on_clear(ensure_guest_dashboard, pages, case_meta):
    case_meta.set(
        "TC-MOB-032",
        CAT,
        "Verify empty-match search shows '0 shown' safely and clearing search restores catalog",
        "Shows (0 shown of ...) cleanly with zero crashes; clearing restores > 0 items",
    )
    ensure_guest_dashboard.go_history()
    hist = pages["hist"]
    hist.search_catalog("ZZZ_NO_MATCH_999")
    assert "(0 shown" in hist.get_drug_count_label()
    assert "(0 shown" in hist.get_polymer_count_label()
    hist.search_catalog("")
    assert "(0 shown" not in hist.get_polymer_count_label()
    case_meta.actual = "Empty-match query showed 0 results and clearing restored full catalog."
