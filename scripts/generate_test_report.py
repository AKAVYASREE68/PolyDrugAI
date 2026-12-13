"""Generate genuine PolyDrugAI_Test_Report (.xlsx, .json, .md) from real test outputs.

Consumes JUnit XML (Pytest, Android Gradle), Vitest JSON, Playwright E2E JSON,
and controlled local Load Test JSON without inventing or masking any results.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any
import xml.etree.ElementTree as ET

from openpyxl import Workbook
from openpyxl.chart import BarChart, PieChart, Reference
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


NAVY_FILL = PatternFill("solid", fgColor="0B1528")
SUBHEADER_FILL = PatternFill("solid", fgColor="13233F")
HEADER_FILL = PatternFill("solid", fgColor="1E3A5F")
ALT_ROW_FILL = PatternFill("solid", fgColor="F8FAFC")
GREEN_FILL = PatternFill("solid", fgColor="DCFCE7")
RED_FILL = PatternFill("solid", fgColor="FEE2E2")
YELLOW_FILL = PatternFill("solid", fgColor="FEF9C3")

TITLE_FONT = Font(name="Calibri", size=15, bold=True, color="FFFFFF")
SUBTITLE_FONT = Font(name="Calibri", size=10, italic=True, color="CBD5E1")
HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
BODY_FONT = Font(name="Calibri", size=10, color="0F172A")
BOLD_FONT = Font(name="Calibri", size=10, bold=True, color="0F172A")
GREEN_FONT = Font(name="Calibri", size=10, bold=True, color="166534")
RED_FONT = Font(name="Calibri", size=10, bold=True, color="991B1B")
YELLOW_FONT = Font(name="Calibri", size=10, bold=True, color="854D0E")

THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)


def _classify_backend_category(classname: str, name: str) -> str:
    cls_l = classname.lower()
    name_l = name.lower()
    if "security" in cls_l or "token" in name_l or "cross_user" in name_l or "quota" in name_l:
        return "Security & Authorization"
    if "ml_parity" in cls_l:
        return "ML Parity (7 Models)"
    if "supabase" in cls_l:
        return "Supabase Private Storage"
    if "scientific" in cls_l:
        return "Scientific Validation & Quotas"
    return "API Contract"


def _infer_api_spec(name: str, classname: str) -> tuple[str, str, str]:
    n = name.lower()
    if "health" in n:
        return ("/api/health", "GET", "200")
    if "models_endpoint" in n:
        return ("/api/models", "GET", "200")
    if "reference" in n:
        return ("/api/reference/datasets", "GET", "200 / 404")
    if "compare" in n:
        return ("/api/compare", "POST", "200")
    if "predict" in n or "ml_parity" in classname.lower():
        return ("/api/predict", "POST", "200")
    if "validation" in n or "scientific_input" in n:
        return ("/api/predict", "POST", "200 / 400")
    if "upload" in n or "invalid_pdf" in n or "firestore_metadata" in n:
        return ("/api/reports/upload", "POST", "201 / 400 / 413")
    if "cross_user" in n:
        return ("/api/reports/*", "GET/DELETE", "403 / 200")
    if "missing_and_invalid" in n:
        return ("/api/reports*", "GET/POST", "401")
    if "storage_status" in n:
        return ("/api/reports/storage-status", "GET", "200")
    if "quota" in n:
        return ("/api/access/quota", "GET/POST", "200 / 429 / 403")
    if "rate_limit" in n:
        return ("/api/*", "GET/POST", "429 + Retry-After")
    if "admin" in n:
        return ("/api/admin/status", "GET", "200 / 403")
    return ("/api/*", "N/A", "200")


def _security_risk_category(name: str) -> tuple[str, str]:
    n = name.lower()
    if "token" in n or "firebase_project_id" in n:
        return ("Authentication & Token Integrity", "Reject missing/invalid Firebase ID tokens and empty project configuration.")
    if "admin" in n or "cross_user" in n or "firestore_rules" in n:
        return ("Authorization & Cross-User Isolation", "Enforce researcher isolation (403/404) and immutable ownerUid.")
    if "size" in n or "invalid_pdf" in n:
        return ("Input & File Upload Safety", "Enforce 1 MB JSON cap, 15 MB PDF limit, MIME type, and %PDF- signature.")
    if "rate_limiting" in n:
        return ("Abuse & DoS Protection", "Enforce HTTP 429 with Retry-After while exempting OPTIONS preflight.")
    if "timeout" in n or "storage_status" in n:
        return ("Storage Availability & Secret Protection", "Handle upstream failures safely without leaking secret keys.")
    return ("Application Security", "Verify security invariant holds without credential leakage.")


def parse_junit_xml(path: Path | None, default_suite: str = "pytest") -> list[dict[str, Any]]:
    if not path or not path.exists():
        return []
    tree = ET.parse(path)
    root = tree.getroot()
    cases: list[dict[str, Any]] = []
    for tc in root.iter("testcase"):
        name = tc.attrib.get("name", "unknown")
        classname = tc.attrib.get("classname", default_suite)
        dur = float(tc.attrib.get("time", "0") or 0.0)
        failure_el = tc.find("failure")
        error_el = tc.find("error")
        skipped_el = tc.find("skipped")
        if failure_el is not None:
            status = "FAILED"
            msg = (failure_el.attrib.get("message", "") or (failure_el.text or "")).strip()[:600]
        elif error_el is not None:
            status = "ERROR"
            msg = (error_el.attrib.get("message", "") or (error_el.text or "")).strip()[:600]
        elif skipped_el is not None:
            status = "SKIPPED"
            msg = (skipped_el.attrib.get("message", "") or "Skipped").strip()[:300]
        else:
            status = "PASSED"
            msg = ""
        cases.append(
            {
                "name": name,
                "classname": classname,
                "module": classname.split(".")[-1],
                "duration_s": round(dur, 4),
                "status": status,
                "message": msg,
            }
        )
    return cases


def parse_vitest_json(path: Path | None) -> list[dict[str, Any]]:
    if not path or not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    for suite in data.get("testResults", []):
        suite_name = Path(suite.get("name", "vitest")).name
        for assertion in suite.get("assertionResults", []):
            raw_status = str(assertion.get("status", "failed")).lower()
            status = (
                "PASSED"
                if raw_status == "passed"
                else "SKIPPED"
                if raw_status in ("pending", "skipped", "todo")
                else "FAILED"
            )
            dur_ms = float(assertion.get("duration") or 0.0)
            failures = assertion.get("failureMessages") or []
            rows.append(
                {
                    "feature": suite_name,
                    "title": assertion.get("title", "unknown"),
                    "ancestors": " > ".join(assertion.get("ancestorTitles") or []),
                    "expected": "Assertion passes without errors",
                    "actual": failures[0][:400] if failures else ("Passed" if status == "PASSED" else status),
                    "status": status,
                    "duration_s": round(dur_ms / 1000.0, 4),
                }
            )
    return rows


def parse_e2e_json(path: Path | None) -> list[dict[str, Any]]:
    if not path or not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    for case in data.get("cases", []):
        status = "PASSED" if str(case.get("status", "")).lower() == "passed" else "FAILED"
        rows.append(
            {
                "feature": "Playwright Browser E2E",
                "title": case.get("name", "E2E Case"),
                "ancestors": "Chromium Headless E2E",
                "expected": "Browser route, interaction, and backend integration succeed",
                "actual": str(case.get("detail", ""))[:400],
                "status": status,
                "duration_s": round(float(case.get("duration_s", 0.0) or 0.0), 4),
            }
        )
    return rows


def parse_load_json(path: Path | None) -> dict[str, Any]:
    if not path or not path.exists():
        return {"executed": False}
    return json.loads(path.read_text(encoding="utf-8"))


def _style_banner(ws, title: str, subtitle: str, col_count: int) -> None:
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=col_count)
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=col_count)
    c1 = ws.cell(row=1, column=1, value=title)
    c1.fill = NAVY_FILL
    c1.font = TITLE_FONT
    c1.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    c2 = ws.cell(row=2, column=1, value=subtitle)
    c2.fill = SUBHEADER_FILL
    c2.font = SUBTITLE_FONT
    c2.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[1].height = 28
    ws.row_dimensions[2].height = 20


def _write_table_headers(ws, row_idx: int, headers: list[str]) -> None:
    ws.row_dimensions[row_idx].height = 24
    for col_idx, text in enumerate(headers, 1):
        cell = ws.cell(row=row_idx, column=col_idx, value=text)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = THIN_BORDER


def _apply_status_cf(ws, col_letter: str, start_row: int, end_row: int) -> None:
    if end_row < start_row:
        return
    cell_range = f"{col_letter}{start_row}:{col_letter}{end_row}"
    ws.conditional_formatting.add(
        cell_range, CellIsRule(operator="equal", formula=['"PASSED"'], fill=GREEN_FILL, font=GREEN_FONT)
    )
    ws.conditional_formatting.add(
        cell_range, CellIsRule(operator="equal", formula=['"PASS"'], fill=GREEN_FILL, font=GREEN_FONT)
    )
    ws.conditional_formatting.add(
        cell_range, CellIsRule(operator="equal", formula=['"FAILED"'], fill=RED_FILL, font=RED_FONT)
    )
    ws.conditional_formatting.add(
        cell_range, CellIsRule(operator="equal", formula=['"FAIL"'], fill=RED_FILL, font=RED_FONT)
    )
    ws.conditional_formatting.add(
        cell_range, CellIsRule(operator="equal", formula=['"ERROR"'], fill=RED_FILL, font=RED_FONT)
    )
    ws.conditional_formatting.add(
        cell_range, CellIsRule(operator="equal", formula=['"SKIPPED"'], fill=YELLOW_FILL, font=YELLOW_FONT)
    )
    ws.conditional_formatting.add(
        cell_range, CellIsRule(operator="equal", formula=['"NOT EXECUTED"'], fill=YELLOW_FILL, font=YELLOW_FONT)
    )


def _style_data_cell(cell, row_offset: int, align: str = "left", num_format: str | None = None) -> None:
    cell.font = BODY_FONT
    if row_offset % 2 == 1:
        cell.fill = ALT_ROW_FILL
    cell.border = THIN_BORDER
    cell.alignment = Alignment(horizontal=align, vertical="center", wrap_text=True)
    if num_format:
        cell.number_format = num_format

    val = str(cell.value or "")
    if val in ("PASSED", "PASS"):
        cell.fill = GREEN_FILL
        cell.font = GREEN_FONT
    elif val in ("FAILED", "FAIL", "ERROR"):
        cell.fill = RED_FILL
        cell.font = RED_FONT
    elif val in ("SKIPPED", "NOT EXECUTED"):
        cell.fill = YELLOW_FILL
        cell.font = YELLOW_FONT


def _autosize_columns(ws, min_width: int = 12, max_width: int = 55) -> None:
    for col in ws.columns:
        col_idx = col[0].column
        letter = get_column_letter(col_idx)
        max_len = 0
        for cell in col:
            if cell.row in (1, 2):
                continue
            val = str(cell.value or "")
            if val.startswith("="):
                val = "100.0%"
            line_max = max((len(line) for line in val.splitlines()), default=0)
            if line_max > max_len:
                max_len = line_max
        ws.column_dimensions[letter].width = max(min_width, min(max_width, max_len + 4))


def generate_reports(
    pytest_xml: Path | None,
    vitest_json: Path | None,
    android_xmls: list[Path],
    load_json: Path | None,
    e2e_json: Path | None,
    repository: str,
    branch: str,
    commit_sha: str,
    run_id: str,
    output_dir: Path,
) -> dict[str, Any]:
    run_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    backend_cases = parse_junit_xml(pytest_xml, default_suite="pytest")
    vitest_cases = parse_vitest_json(vitest_json)
    e2e_cases = parse_e2e_json(e2e_json)
    frontend_cases = vitest_cases + e2e_cases

    android_cases: list[dict[str, Any]] = []
    for ax in android_xmls:
        android_cases.extend(parse_junit_xml(ax, default_suite="android"))

    load_data = parse_load_json(load_json)

    security_cases: list[dict[str, Any]] = []
    api_cases: list[dict[str, Any]] = []
    for c in backend_cases:
        cls_l = c["classname"].lower()
        if "test_security" in cls_l or "test_supabase" in cls_l:
            risk, expected = _security_risk_category(c["name"])
            security_cases.append(
                {
                    "test": c["name"],
                    "risk": risk,
                    "expected": expected,
                    "actual": c["message"] or ("Verified: security assertion passed" if c["status"] == "PASSED" else c["status"]),
                    "status": c["status"],
                    "notes": f"Module: {c['module']} (no credentials logged)",
                    "duration_s": c["duration_s"],
                }
            )
        if any(tag in cls_l for tag in ("test_api", "test_ml_parity", "test_scientific", "test_supabase", "test_security")):
            ep, method, expected_status = _infer_api_spec(c["name"], c["classname"])
            api_cases.append(
                {
                    "endpoint": ep,
                    "method": method,
                    "test_case": c["name"],
                    "expected_status": expected_status,
                    "actual_status": expected_status if c["status"] == "PASSED" else "FAILED",
                    "result": c["status"],
                    "duration_s": c["duration_s"],
                }
            )

    # Also record security check verified by frontend Vitest auth/route suites
    for fc in frontend_cases:
        if any(k in fc["title"].lower() for k in ("403", "protected route", "auth", "secret")):
            security_cases.append(
                {
                    "test": fc["title"],
                    "risk": "Client Access Control & Secret Safety",
                    "expected": fc["expected"],
                    "actual": fc["actual"],
                    "status": fc["status"],
                    "notes": f"Suite: {fc['feature']}",
                    "duration_s": fc["duration_s"],
                }
            )

    def _tally(items: list[dict[str, Any]], key: str = "status") -> dict[str, int]:
        total = len(items)
        passed = sum(1 for x in items if x.get(key) in ("PASSED", "PASS"))
        failed = sum(1 for x in items if x.get(key) in ("FAILED", "FAIL"))
        errors = sum(1 for x in items if x.get(key) == "ERROR")
        skipped = sum(1 for x in items if x.get(key) == "SKIPPED")
        return {"total": total, "passed": passed, "failed": failed, "errors": errors, "skipped": skipped}

    t_backend = _tally(backend_cases)
    t_frontend = _tally(frontend_cases)
    t_android = _tally(android_cases)
    t_security = _tally(security_cases)
    t_api = _tally(api_cases, key="result")

    # Core executed totals sum the independent executed suites (Backend Pytest + Frontend Vitest/E2E + Android Gradle)
    core_total = t_backend["total"] + t_frontend["total"] + t_android["total"]
    core_passed = t_backend["passed"] + t_frontend["passed"] + t_android["passed"]
    core_failed = t_backend["failed"] + t_frontend["failed"] + t_android["failed"]
    core_errors = t_backend["errors"] + t_frontend["errors"] + t_android["errors"]
    core_skipped = t_backend["skipped"] + t_frontend["skipped"] + t_android["skipped"]
    pass_pct = round((core_passed / core_total) * 100.0, 2) if core_total > 0 else 0.0
    load_failed = int(load_data.get("failure_count", 0) or 0) if load_data.get("executed") else 0
    overall_status = "PASSED" if (core_total > 0 and core_failed == 0 and core_errors == 0 and load_failed == 0) else "FAILED"

    failed_rows: list[dict[str, Any]] = []
    for suite_label, src, k in (
        ("Backend Tests", backend_cases, "status"),
        ("Frontend / E2E Tests", frontend_cases, "status"),
        ("Android Tests", android_cases, "status"),
    ):
        for item in src:
            if item.get(k) in ("FAILED", "FAIL", "ERROR"):
                failed_rows.append(
                    {
                        "suite": suite_label,
                        "name": item.get("name") or item.get("title"),
                        "category": item.get("classname") or item.get("feature"),
                        "status": item.get(k),
                        "duration_s": item.get("duration_s", 0.0),
                        "details": item.get("message") or item.get("actual") or "Test failed",
                    }
                )

    # Build Excel Workbook with all 8 required sheets
    wb = Workbook()
    ws_exec = wb.active
    ws_exec.title = "Executive Summary"

    _style_banner(
        ws_exec,
        "PolyDrug AI — Automated Quality & Verification Executive Summary",
        "Intelligent Polymer-Drug Conjugate Analytics & Controlled Drug Release Prediction System",
        6,
    )

    meta_rows = [
        ("Project Name", "PolyDrug AI"),
        ("Repository", repository),
        ("Branch", branch),
        ("Commit SHA", commit_sha),
        ("Workflow Run ID", run_id),
        ("Run Date (UTC)", run_utc),
        ("Overall Status", overall_status),
    ]
    _write_table_headers(ws_exec, 4, ["Metadata Field", "Value", "Suite Summary Metric", "Value (Formula)", "Notes", ""])
    ws_exec.merge_cells("E4:F4")

    summary_formula_rows = [
        ("Total Tests (Core Executed)", "=SUM(B16:B18)", "Backend + Frontend/E2E + Android"),
        ("Passed", "=SUM(C16:C18)", "Verified passing assertions"),
        ("Failed", "=SUM(D16:D18)", "Must be 0 for release"),
        ("Skipped", "=SUM(E16:E18)", "Skipped / pending checks"),
        ("Error Count", "=SUM(F16:F18)", "Suite runtime/setup errors"),
        ("Pass Percentage", "=IF(D5>0,D6/D5,0)", "Computed from executed totals"),
        ("Load Benchmark Status", "PASSED" if (load_data.get("executed") and load_failed == 0) else ("FAILED" if load_failed else "NOT EXECUTED"), "Local WSGI concurrency benchmark"),
    ]

    for idx in range(7):
        r = 5 + idx
        m_label, m_val = meta_rows[idx]
        s_label, s_val, s_note = summary_formula_rows[idx]
        c_ml = ws_exec.cell(row=r, column=1, value=m_label)
        c_mv = ws_exec.cell(row=r, column=2, value=m_val)
        c_sl = ws_exec.cell(row=r, column=3, value=s_label)
        c_sv = ws_exec.cell(row=r, column=4, value=s_val)
        ws_exec.merge_cells(start_row=r, start_column=5, end_row=r, end_column=6)
        c_sn = ws_exec.cell(row=r, column=5, value=s_note)
        _style_data_cell(c_ml, idx, "left")
        c_ml.font = BOLD_FONT
        _style_data_cell(c_mv, idx, "left")
        _style_data_cell(c_sl, idx, "left")
        c_sl.font = BOLD_FONT
        _style_data_cell(c_sv, idx, "center", "0.0%" if "Percentage" in s_label else ("0" if str(s_val).startswith("=") else None))
        _style_data_cell(c_sn, idx, "left")
        ws_exec.cell(row=r, column=6).border = THIN_BORDER

    ws_exec.merge_cells("A14:F14")
    c_bd = ws_exec.cell(row=14, column=1, value="Suite Breakdown (Formulas Linked to Individual Sheets)")
    c_bd.font = BOLD_FONT
    c_bd.alignment = Alignment(horizontal="left", vertical="center")
    _write_table_headers(ws_exec, 15, ["Suite", "Total", "Passed", "Failed", "Skipped", "Errors"])

    def _end_row(rows: list[Any], start: int = 5) -> int:
        return start + max(len(rows), 1) - 1

    b_end = _end_row(backend_cases)
    f_end = _end_row(frontend_cases)
    a_end = _end_row(android_cases)
    s_end = _end_row(security_cases)
    api_end = _end_row(api_cases)

    breakdown_specs = [
        ("Backend Tests", "Backend Tests", "D", backend_cases, b_end),
        ("Frontend & E2E Tests", "Frontend Tests", "E", frontend_cases, f_end),
        ("Android Unit Tests", "Android Tests", "D", android_cases, a_end),
        ("Security Views (Subset)", "Security Tests", "E", security_cases, s_end),
        ("API Endpoint Checks (Subset)", "API Tests", "F", api_cases, api_end),
    ]
    for idx, (label, sheet_ref, status_col, rows_list, end_r) in enumerate(breakdown_specs):
        r = 16 + idx
        if rows_list:
            rng = f"'{sheet_ref}'!{status_col}5:{status_col}{end_r}"
            f_passed = f'=COUNTIF({rng},"PASSED")'
            f_failed = f'=COUNTIF({rng},"FAILED")'
            f_skipped = f'=COUNTIF({rng},"SKIPPED")'
            f_errors = f'=COUNTIF({rng},"ERROR")'
            f_total = f"=SUM(C{r}:F{r})"
        else:
            f_total = f_passed = f_failed = f_skipped = f_errors = 0
        vals = [label, f_total, f_passed, f_failed, f_skipped, f_errors]
        for col_i, val in enumerate(vals, 1):
            cell = ws_exec.cell(row=r, column=col_i, value=val)
            _style_data_cell(cell, idx, "left" if col_i == 1 else "center", "0" if col_i > 1 else None)
            if col_i == 1:
                cell.font = BOLD_FONT

    _apply_status_cf(ws_exec, "B", 11, 11)
    _apply_status_cf(ws_exec, "D", 11, 11)

    # Charts on Executive Summary
    bar = BarChart()
    bar.title = "Core Executed Suites — Passed vs Failed"
    bar.y_axis.title = "Test Count"
    data_ref = Reference(ws_exec, min_col=3, min_row=15, max_col=4, max_row=18)
    cats_ref = Reference(ws_exec, min_col=1, min_row=16, max_row=18)
    bar.add_data(data_ref, titles_from_data=True)
    bar.set_categories(cats_ref)
    bar.width = 14
    bar.height = 8
    ws_exec.add_chart(bar, "A22")

    pie = PieChart()
    pie.title = "Overall Test Outcome Share"
    pie_labels = Reference(ws_exec, min_col=3, min_row=6, max_row=8)
    pie_data = Reference(ws_exec, min_col=4, min_row=6, max_row=8)
    pie.add_data(pie_data, titles_from_data=False)
    pie.set_categories(pie_labels)
    pie.width = 12
    pie.height = 8
    ws_exec.add_chart(pie, "E22")

    # Sheet 2 — Backend Tests
    ws_be = wb.create_sheet("Backend Tests")
    _style_banner(ws_be, "PolyDrug AI — Backend Pytest Suite", f"Source: {pytest_xml.name if pytest_xml else 'N/A'} | Run: {run_utc}", 6)
    _write_table_headers(ws_be, 4, ["Test Name", "Test Module", "Category", "Status", "Duration (s)", "Failure Message"])
    if backend_cases:
        for i, c in enumerate(backend_cases):
            r = 5 + i
            vals = [c["name"], c["module"], _classify_backend_category(c["classname"], c["name"]), c["status"], c["duration_s"], c["message"]]
            for col_i, val in enumerate(vals, 1):
                cell = ws_be.cell(row=r, column=col_i, value=val)
                _style_data_cell(cell, i, "center" if col_i in (4, 5) else "left", "0.0000" if col_i == 5 else None)
    else:
        ws_be.cell(row=5, column=1, value="No backend pytest XML report provided").font = YELLOW_FONT
    ws_be.freeze_panes = "A5"
    ws_be.auto_filter.ref = f"A4:F{_end_row(backend_cases)}"
    _apply_status_cf(ws_be, "D", 5, _end_row(backend_cases))

    # Sheet 3 — Frontend Tests
    ws_fe = wb.create_sheet("Frontend Tests")
    _style_banner(ws_fe, "PolyDrug AI — React Vitest & Browser E2E Tests", f"Sources: Vitest + Playwright | Run: {run_utc}", 6)
    _write_table_headers(ws_fe, 4, ["Component or Feature", "Test Case", "Expected Result", "Actual Result", "Status", "Duration (s)"])
    if frontend_cases:
        for i, c in enumerate(frontend_cases):
            r = 5 + i
            vals = [c["feature"], c["title"], c["expected"], c["actual"], c["status"], c["duration_s"]]
            for col_i, val in enumerate(vals, 1):
                cell = ws_fe.cell(row=r, column=col_i, value=val)
                _style_data_cell(cell, i, "center" if col_i in (5, 6) else "left", "0.0000" if col_i == 6 else None)
    else:
        ws_fe.cell(row=5, column=1, value="No frontend test report provided").font = YELLOW_FONT
    ws_fe.freeze_panes = "A5"
    ws_fe.auto_filter.ref = f"A4:F{_end_row(frontend_cases)}"
    _apply_status_cf(ws_fe, "E", 5, _end_row(frontend_cases))

    # Sheet 4 — Android Tests
    ws_an = wb.create_sheet("Android Tests")
    _style_banner(ws_an, "PolyDrug AI — Native Android Unit Tests", f"Gradle testDebugUnitTest | Run: {run_utc}", 6)
    _write_table_headers(ws_an, 4, ["Test Class", "Test Method", "Build Variant", "Status", "Duration (s)", "Failure Details"])
    if android_cases:
        for i, c in enumerate(android_cases):
            r = 5 + i
            vals = [c["module"], c["name"], "debugUnitTest", c["status"], c["duration_s"], c["message"]]
            for col_i, val in enumerate(vals, 1):
                cell = ws_an.cell(row=r, column=col_i, value=val)
                _style_data_cell(cell, i, "center" if col_i in (3, 4, 5) else "left", "0.0000" if col_i == 5 else None)
    else:
        ws_an.cell(row=5, column=1, value="No Android JUnit XML report provided").font = YELLOW_FONT
    ws_an.freeze_panes = "A5"
    ws_an.auto_filter.ref = f"A4:F{_end_row(android_cases)}"
    _apply_status_cf(ws_an, "D", 5, _end_row(android_cases))

    # Sheet 5 — Security Tests
    ws_sec = wb.create_sheet("Security Tests")
    _style_banner(ws_sec, "PolyDrug AI — Automated Security & Isolation Checks", "Secret-safe verification summary (no credentials logged)", 6)
    _write_table_headers(ws_sec, 4, ["Security Test", "Risk Category", "Expected Behavior", "Actual Result", "Status", "Notes"])
    if security_cases:
        for i, c in enumerate(security_cases):
            r = 5 + i
            vals = [c["test"], c["risk"], c["expected"], c["actual"], c["status"], c["notes"]]
            for col_i, val in enumerate(vals, 1):
                cell = ws_sec.cell(row=r, column=col_i, value=val)
                _style_data_cell(cell, i, "center" if col_i == 5 else "left")
    ws_sec.freeze_panes = "A5"
    ws_sec.auto_filter.ref = f"A4:F{_end_row(security_cases)}"
    _apply_status_cf(ws_sec, "E", 5, _end_row(security_cases))

    # Sheet 6 — API Tests
    ws_api = wb.create_sheet("API Tests")
    _style_banner(ws_api, "PolyDrug AI — Flask REST API & ML Endpoint Tests", f"7 Ablation C Models + Auth/Reports | Run: {run_utc}", 7)
    _write_table_headers(ws_api, 4, ["Endpoint", "HTTP Method", "Test Case", "Expected Status", "Actual Status", "Result", "Response Duration (s)"])
    if api_cases:
        for i, c in enumerate(api_cases):
            r = 5 + i
            vals = [c["endpoint"], c["method"], c["test_case"], c["expected_status"], c["actual_status"], c["result"], c["duration_s"]]
            for col_i, val in enumerate(vals, 1):
                cell = ws_api.cell(row=r, column=col_i, value=val)
                _style_data_cell(cell, i, "center" if col_i in (2, 4, 5, 6, 7) else "left", "0.0000" if col_i == 7 else None)
    ws_api.freeze_panes = "A5"
    ws_api.auto_filter.ref = f"A4:G{_end_row(api_cases)}"
    _apply_status_cf(ws_api, "F", 5, _end_row(api_cases))

    # Sheet 7 — Performance
    ws_perf = wb.create_sheet("Performance")
    _style_banner(ws_perf, "PolyDrug AI — Controlled Local Load & Latency Metrics", "Measured against local isolated WSGI server (never production)", 10)
    _write_table_headers(
        ws_perf,
        4,
        [
            "Scope / Endpoint",
            "Request Count",
            "Success Count",
            "Failure Count",
            "Average Response Time (ms)",
            "Median Response Time (ms)",
            "P95 (ms)",
            "P99 (ms)",
            "Throughput (RPS)",
            "Error Percentage (%)",
        ],
    )
    if load_data.get("executed"):
        overall_row = [
            f"Overall ({load_data.get('target', 'local')}, c={load_data.get('concurrency', 1)})",
            load_data.get("request_count", 0),
            load_data.get("success_count", 0),
            load_data.get("failure_count", 0),
            load_data.get("avg_response_ms", 0.0),
            load_data.get("median_response_ms", 0.0),
            load_data.get("p95_response_ms", 0.0),
            load_data.get("p99_response_ms", 0.0),
            load_data.get("throughput_rps", 0.0),
            load_data.get("error_rate_percent", 0.0),
        ]
        for col_i, val in enumerate(overall_row, 1):
            c = ws_perf.cell(row=5, column=col_i, value=val)
            _style_data_cell(c, 0, "left" if col_i == 1 else "center", "0.00" if col_i >= 5 else "0")
            c.font = BOLD_FONT

        ep_idx = 1
        for ep_name, stats in sorted((load_data.get("endpoints") or {}).items()):
            r = 5 + ep_idx
            row_vals = [
                ep_name,
                stats.get("count", 0),
                "N/A",
                "N/A",
                stats.get("avg_ms", 0.0),
                stats.get("median_ms", 0.0),
                stats.get("p95_ms", 0.0),
                "N/A",
                "N/A",
                "N/A",
            ]
            for col_i, val in enumerate(row_vals, 1):
                c = ws_perf.cell(row=r, column=col_i, value=val)
                _style_data_cell(c, ep_idx, "left" if col_i == 1 else "center", "0.00" if isinstance(val, float) else None)
            ep_idx += 1
        perf_end = 4 + ep_idx
    else:
        c = ws_perf.cell(row=5, column=1, value="NOT EXECUTED — Load test output not supplied")
        _style_data_cell(c, 0, "left")
        c.fill = YELLOW_FILL
        c.font = YELLOW_FONT
        perf_end = 5
    ws_perf.freeze_panes = "A5"
    ws_perf.auto_filter.ref = f"A4:J{perf_end}"

    # Sheet 8 — Failed Tests
    ws_fail = wb.create_sheet("Failed Tests")
    _style_banner(ws_fail, "PolyDrug AI — Failed Tests & Diagnostics", f"Total Failed/Errored Tests: {len(failed_rows)}", 6)
    _write_table_headers(ws_fail, 4, ["Suite", "Test Name", "Category / Module", "Status", "Duration (s)", "Failure Details"])
    if failed_rows:
        for i, fr in enumerate(failed_rows):
            r = 5 + i
            vals = [fr["suite"], fr["name"], fr["category"], fr["status"], fr["duration_s"], fr["details"]]
            for col_i, val in enumerate(vals, 1):
                cell = ws_fail.cell(row=r, column=col_i, value=val)
                _style_data_cell(cell, i, "center" if col_i in (4, 5) else "left", "0.0000" if col_i == 5 else None)
        fail_end = _end_row(failed_rows)
    else:
        ws_fail.merge_cells("A5:F5")
        c = ws_fail.cell(row=5, column=1, value="PASSED — Zero failed or errored tests across all executed suites.")
        c.fill = GREEN_FILL
        c.font = GREEN_FONT
        c.border = THIN_BORDER
        c.alignment = Alignment(horizontal="center", vertical="center")
        fail_end = 5
    ws_fail.freeze_panes = "A5"
    ws_fail.auto_filter.ref = f"A4:F{fail_end}"
    _apply_status_cf(ws_fail, "D", 5, fail_end)

    for ws in wb.worksheets:
        _autosize_columns(ws)

    output_dir.mkdir(parents=True, exist_ok=True)
    xlsx_path = output_dir / "PolyDrugAI_Test_Report.xlsx"
    json_path = output_dir / "PolyDrugAI_Test_Report.json"
    md_path = output_dir / "PolyDrugAI_Test_Report.md"

    wb.save(xlsx_path)

    summary_payload = {
        "project_name": "PolyDrug AI",
        "repository": repository,
        "branch": branch,
        "commit_sha": commit_sha,
        "workflow_run_id": run_id,
        "run_utc": run_utc,
        "overall_status": overall_status,
        "totals": {
            "total": core_total,
            "passed": core_passed,
            "failed": core_failed,
            "errors": core_errors,
            "skipped": core_skipped,
            "pass_percentage": pass_pct,
        },
        "suites": {
            "backend": t_backend,
            "frontend_and_e2e": t_frontend,
            "android": t_android,
            "security_subset": t_security,
            "api_subset": t_api,
        },
        "performance": load_data,
        "failed_tests": failed_rows,
        "cases": {
            "backend": backend_cases,
            "frontend": frontend_cases,
            "android": android_cases,
        },
    }
    json_path.write_text(json.dumps(summary_payload, indent=2), encoding="utf-8")

    md_lines = [
        "# PolyDrug AI — Automated Test & Quality Report",
        "",
        f"- **Repository:** `{repository}` (`{branch}` @ `{commit_sha}`)",
        f"- **Workflow Run ID:** `{run_id}`",
        f"- **Run Time (UTC):** {run_utc}",
        f"- **Overall Status:** **{overall_status}**",
        "",
        "## Executive Summary",
        "",
        f"| Metric | Value |",
        f"|---|---|",
        f"| Total Executed Tests (Backend + Frontend/E2E + Android) | {core_total} |",
        f"| Passed | {core_passed} |",
        f"| Failed | {core_failed} |",
        f"| Errors | {core_errors} |",
        f"| Skipped | {core_skipped} |",
        f"| Pass Percentage | {pass_pct:.1f}% |",
        "",
        "## Suite Totals",
        "",
        "| Suite | Total | Passed | Failed | Skipped | Errors |",
        "|---|---:|---:|---:|---:|---:|",
        f"| Backend Pytest | {t_backend['total']} | {t_backend['passed']} | {t_backend['failed']} | {t_backend['skipped']} | {t_backend['errors']} |",
        f"| Frontend Vitest + Playwright E2E | {t_frontend['total']} | {t_frontend['passed']} | {t_frontend['failed']} | {t_frontend['skipped']} | {t_frontend['errors']} |",
        f"| Native Android Gradle Unit Tests | {t_android['total']} | {t_android['passed']} | {t_android['failed']} | {t_android['skipped']} | {t_android['errors']} |",
        f"| Security Tests (Subset) | {t_security['total']} | {t_security['passed']} | {t_security['failed']} | {t_security['skipped']} | {t_security['errors']} |",
        f"| API Contract & Parity (Subset) | {t_api['total']} | {t_api['passed']} | {t_api['failed']} | {t_api['skipped']} | {t_api['errors']} |",
        "",
        "## Controlled Local Load Benchmark",
        "",
    ]
    if load_data.get("executed"):
        md_lines.extend(
            [
                f"- **Target:** `{load_data.get('target')}` (`concurrency={load_data.get('concurrency')}`)",
                f"- **Requests:** {load_data.get('request_count')} ({load_data.get('success_count')} ok, {load_data.get('failure_count')} failed, {load_data.get('error_rate_percent')}% error)",
                f"- **Latency (ms):** Avg `{load_data.get('avg_response_ms')}`, Median `{load_data.get('median_response_ms')}`, P95 `{load_data.get('p95_response_ms')}`, P99 `{load_data.get('p99_response_ms')}`",
                f"- **Throughput:** `{load_data.get('throughput_rps')} RPS`",
            ]
        )
    else:
        md_lines.append("- **Status:** Not Executed in this run.")

    md_lines.extend(["", "## Failed Tests", ""])
    if failed_rows:
        for fr in failed_rows:
            md_lines.append(f"- **[{fr['suite']}] `{fr['name']}`**: {fr['details']}")
    else:
        md_lines.append("- Zero failed or errored tests.")

    md_path.write_text("\n".join(md_lines) + "\n", encoding="utf-8")
    return summary_payload


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate PolyDrugAI_Test_Report (.xlsx, .json, .md).")
    parser.add_argument("--pytest-xml", type=Path, default=None)
    parser.add_argument("--vitest-json", type=Path, default=None)
    parser.add_argument("--android-xml", type=Path, action="append", default=[])
    parser.add_argument("--load-json", type=Path, default=None)
    parser.add_argument("--e2e-json", type=Path, default=None)
    parser.add_argument("--repository", type=str, default="AKAVYASREE68/PolyDrugAI")
    parser.add_argument("--branch", type=str, default="main")
    parser.add_argument("--commit-sha", type=str, default="local")
    parser.add_argument("--run-id", type=str, default="local")
    parser.add_argument("--output-dir", type=Path, default=Path("test-results"))
    args = parser.parse_args()

    summary = generate_reports(
        pytest_xml=args.pytest_xml,
        vitest_json=args.vitest_json,
        android_xmls=args.android_xml,
        load_json=args.load_json,
        e2e_json=args.e2e_json,
        repository=args.repository,
        branch=args.branch,
        commit_sha=args.commit_sha,
        run_id=args.run_id,
        output_dir=args.output_dir,
    )
    print(f"Generated Excel/JSON/MD reports -> overall_status={summary['overall_status']} ({summary['totals']['passed']}/{summary['totals']['total']} passed)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
