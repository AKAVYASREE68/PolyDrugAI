"""Generate PolyDrugAI_Complete_Test_Report (.xlsx, .json, .md) with 13 genuine sheets.

Aggregates real artifacts from:
- Backend Pytest (JUnit XML)
- Frontend React Vitest (JSON)
- Android Gradle Unit Tests (JUnit XML)
- Appium Android UI Suite (JSON; NOT EXECUTED if device/Appium absent)
- Browser E2E Playwright / Selenium (JSON; Selenium explicitly marked NOT EXECUTED if Playwright ran)
- Security Policy Suite (JSON + security pytest cases)
- SAST Results (Bandit, pip-audit, npm audit, XSS sink & repo hygiene JSON)
- DAST Results (Isolated local HTTP probes JSON)
- Load Test Results (Controlled local WSGI benchmark JSON)
- Build Results (Backend model load, Vite dist, Android APK JSON)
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
GREY_FILL = PatternFill("solid", fgColor="E2E8F0")

TITLE_FONT = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
SUBTITLE_FONT = Font(name="Calibri", size=10, italic=True, color="CBD5E1")
HEADER_FONT = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
BODY_FONT = Font(name="Calibri", size=10, color="0F172A")
BOLD_FONT = Font(name="Calibri", size=10, bold=True, color="0F172A")

GREEN_FONT = Font(name="Calibri", size=10, bold=True, color="166534")
RED_FONT = Font(name="Calibri", size=10, bold=True, color="991B1B")
YELLOW_FONT = Font(name="Calibri", size=10, bold=True, color="854D0E")
GREY_FONT = Font(name="Calibri", size=10, bold=True, color="334155")

THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)

STANDARD_HEADERS = [
    "Test Name",
    "Test Suite",
    "Actual Status",
    "Execution Duration (s)",
    "Expected Result",
    "Actual Result",
    "Failure Reason",
    "Evidence / Report Reference",
]


def _make_record(
    *,
    name: str,
    suite: str,
    status: str,
    duration_s: float = 0.0,
    expected: str = "",
    actual: str = "",
    failure_reason: str = "",
    reference: str = "",
) -> dict[str, Any]:
    norm = str(status or "NOT EXECUTED").upper()
    if norm == "PASS":
        norm = "PASSED"
    elif norm == "FAIL":
        norm = "FAILED"
    elif norm not in {"PASSED", "FAILED", "ERROR", "SKIPPED", "NOT EXECUTED"}:
        norm = "FAILED"
    return {
        "name": name,
        "suite": suite,
        "status": norm,
        "duration_s": round(float(duration_s or 0.0), 4),
        "expected": expected,
        "actual": actual,
        "failure_reason": failure_reason,
        "reference": reference,
    }


def _not_executed_row(name: str, suite: str, reason: str, reference: str) -> dict[str, Any]:
    return _make_record(
        name=name,
        suite=suite,
        status="NOT EXECUTED",
        duration_s=0.0,
        expected="Suite executed and reported real test assertions",
        actual=reason,
        failure_reason="",
        reference=reference,
    )


def parse_junit_xml(path: Path | None, suite_label: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Return (non_security_records, security_pytest_records)."""
    if not path or not path.exists():
        return [], []
    tree = ET.parse(path)
    root = tree.getroot()
    normal: list[dict[str, Any]] = []
    security: list[dict[str, Any]] = []

    for tc in root.iter("testcase"):
        name = tc.attrib.get("name", "unknown")
        classname = tc.attrib.get("classname", suite_label)
        dur = float(tc.attrib.get("time", "0") or 0.0)
        failure_el = tc.find("failure")
        error_el = tc.find("error")
        skipped_el = tc.find("skipped")
        if failure_el is not None:
            status = "FAILED"
            msg = (failure_el.attrib.get("message", "") or (failure_el.text or "")).strip()[:500]
            actual = f"Failed in {classname.split('.')[-1]}"
        elif error_el is not None:
            status = "ERROR"
            msg = (error_el.attrib.get("message", "") or (error_el.text or "")).strip()[:500]
            actual = f"Error in {classname.split('.')[-1]}"
        elif skipped_el is not None:
            status = "SKIPPED"
            msg = (skipped_el.attrib.get("message", "") or "Skipped").strip()[:300]
            actual = msg
        else:
            status = "PASSED"
            msg = ""
            actual = "Passed all assertions"

        is_sec_pytest = "test_security" in classname.lower()
        rec = _make_record(
            name=name,
            suite="Security Tests (Pytest)" if is_sec_pytest else suite_label,
            status=status,
            duration_s=dur,
            expected=f"Assertion passes cleanly in {classname.split('.')[-1]}",
            actual=actual,
            failure_reason=msg if status in ("FAILED", "ERROR") else "",
            reference=f"{path.name}::{classname}",
        )
        if is_sec_pytest:
            security.append(rec)
        else:
            normal.append(rec)
    return normal, security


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
            reason = str(failures[0])[:500] if failures else ""
            rows.append(
                _make_record(
                    name=str(assertion.get("title", "unknown")),
                    suite=f"Vitest ({suite_name})",
                    status=status,
                    duration_s=dur_ms / 1000.0,
                    expected="React component/logic assertion passes",
                    actual=reason[:200] if reason else ("Passed" if status == "PASSED" else status),
                    failure_reason=reason,
                    reference=f"{path.name}::{suite_name}",
                )
            )
    return rows


def parse_appium_json(path: Path | None) -> list[dict[str, Any]]:
    if not path or not path.exists():
        return [
            _not_executed_row(
                "Appium Native Android UI Suite",
                "Appium Tests",
                "NOT EXECUTED — appium-test-report.json not supplied (no Appium server/device attached).",
                "appium-test-report.json",
            )
        ]
    data = json.loads(path.read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    for c in data.get("cases", []):
        dur_s = float(c.get("duration_s") if "duration_s" in c else float(c.get("durationMs", 0.0) or 0.0) / 1000.0)
        cat = str(c.get("category") or c.get("suite") or "Appium Native Android UI")
        rows.append(
            _make_record(
                name=str(c.get("test_name") or c.get("name") or "Appium Case"),
                suite=cat,
                status=str(c.get("status", "NOT EXECUTED")),
                duration_s=dur_s,
                expected=str(c.get("expected", "")),
                actual=str(c.get("actual", "")),
                failure_reason=str(c.get("failure_reason", "")),
                reference=path.name,
            )
        )
    if not rows:
        rows.append(
            _not_executed_row(
                "Appium Native Android UI Suite",
                "Appium Tests",
                str(data.get("reason") or "Appium suite returned zero test records."),
                path.name,
            )
        )
    return rows


def parse_e2e_and_selenium(e2e_path: Path | None, selenium_js_path: Path | None = None) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    has_selenium = False
    if selenium_js_path and selenium_js_path.exists():
        sel_data = json.loads(selenium_js_path.read_text(encoding="utf-8"))
        for c in sel_data.get("cases", []):
            has_selenium = True
            status = str(c.get("status", "FAILED")).upper()
            rows.append(
                _make_record(
                    name=f"[{c.get('id', 'SEL')}] {c.get('name', 'Selenium Case')}",
                    suite=f"Node.js Selenium ({c.get('category', 'E2E')})",
                    status=status,
                    duration_s=round(float(c.get("durationMs", 0.0) or 0.0) / 1000.0, 4),
                    expected=str(c.get("expected", "")),
                    actual=str(c.get("actual", ""))[:350],
                    failure_reason=str(c.get("failureReason", ""))[:500],
                    reference=selenium_js_path.name,
                )
            )
    if e2e_path and e2e_path.exists():
        data = json.loads(e2e_path.read_text(encoding="utf-8"))
        for c in data.get("cases", []):
            raw_status = str(c.get("status", "failed")).lower()
            status = "PASSED" if raw_status == "passed" else "FAILED"
            detail = str(c.get("detail", ""))
            rows.append(
                _make_record(
                    name=str(c.get("name", "Playwright Case")),
                    suite="Playwright Chromium E2E",
                    status=status,
                    duration_s=float(c.get("duration_s", 0.0) or 0.0),
                    expected="Built React frontend + Flask API user flow completes without console errors",
                    actual=detail[:350],
                    failure_reason=detail[:500] if status == "FAILED" else "",
                    reference=e2e_path.name,
                )
            )
    if not has_selenium:
        rows.append(
            _make_record(
                name="Selenium WebDriver Browser Suite",
                suite="Selenium WebDriver",
                status="NOT EXECUTED",
                duration_s=0.0,
                expected="Selenium WebDriver browser automation execution",
                actual="NOT EXECUTED — Node.js Selenium WebDriver results not supplied.",
                failure_reason="",
                reference="tests/selenium-web-js/run-selenium-tests.mjs",
            )
        )
    return rows


def parse_security_policy_json(path: Path | None, security_pytests: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows = list(security_pytests)
    if path and path.exists():
        data = json.loads(path.read_text(encoding="utf-8"))
        for c in data.get("checks", []):
            rows.append(
                _make_record(
                    name=str(c.get("check_name", "Security Policy Check")),
                    suite="Security Policy Audit",
                    status=str(c.get("status", "FAILED")),
                    duration_s=float(c.get("duration_s", 0.0) or 0.0),
                    expected=str(c.get("expected", "")),
                    actual=str(c.get("actual", "")),
                    failure_reason=str(c.get("failure_reason", "")),
                    reference=path.name,
                )
            )
    return rows


def parse_sast_json(path: Path | None) -> list[dict[str, Any]]:
    if not path or not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    for c in data.get("checks", []):
        rows.append(
            _make_record(
                name=str(c.get("check_name", "SAST Check")),
                suite=f"SAST ({c.get('tool', 'scanner')})",
                status=str(c.get("status", "NOT EXECUTED")),
                duration_s=float(c.get("duration_s", 0.0) or 0.0),
                expected=str(c.get("expected", "")),
                actual=str(c.get("actual", "")),
                failure_reason=str(c.get("failure_reason", "")),
                reference=path.name,
            )
        )
    return rows


def parse_dast_json(path: Path | None) -> list[dict[str, Any]]:
    if not path or not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    for p in data.get("probes", []):
        rows.append(
            _make_record(
                name=str(p.get("name", "DAST Probe")),
                suite=f"DAST ({p.get('risk', 'API')})",
                status=str(p.get("status", "FAILED")),
                duration_s=float(p.get("duration_s", 0.0) or 0.0),
                expected=str(p.get("expected", "")),
                actual=str(p.get("actual", "")),
                failure_reason=str(p.get("failure_reason", "")),
                reference=path.name,
            )
        )
    return rows


def parse_build_json(path: Path | None) -> list[dict[str, Any]]:
    if not path or not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    for b in data.get("builds", []):
        rows.append(
            _make_record(
                name=str(b.get("name", "Build Target")),
                suite="Build & Artifact Verification",
                status=str(b.get("status", "NOT EXECUTED")),
                duration_s=float(b.get("duration_s", 0.0) or 0.0),
                expected=str(b.get("expected", "")),
                actual=str(b.get("actual", "")),
                failure_reason=str(b.get("failure_reason", "")),
                reference=str(b.get("reference", path.name)),
            )
        )
    return rows


def parse_load_json(path: Path | None) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    if not path or not path.exists():
        raw: dict[str, Any] = {"executed": False}
        rec = _not_executed_row(
            "Controlled Local Load Benchmark",
            "Load Test",
            "Load benchmark artifact was not generated in this run.",
            "PolyDrugAI_400_Load_Test_Report.json",
        )
        return raw, [rec]
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not raw.get("executed"):
        return raw, [_not_executed_row("Controlled Local Load Benchmark", "Load Test", "Load test skipped.", path.name)]

    # Normalize both 400-case JSON schema and legacy load-test-results.json schema
    if "total_cases" in raw and "request_count" not in raw:
        total = int(raw.get("total_cases", 0) or 0)
        ok_cnt = int(raw.get("passed", 0) or 0)
        fail_cnt = int(raw.get("failed", 0) or 0)
        raw["request_count"] = total
        raw["success_count"] = ok_cnt
        raw["failure_count"] = fail_cnt
        raw["avg_response_ms"] = raw.get("avg_ms", 0.0)
        raw["median_response_ms"] = raw.get("median_ms", 0.0)
        raw["p95_response_ms"] = raw.get("p95_ms", 0.0)
        raw["p99_response_ms"] = raw.get("p99_ms", 0.0)
        raw["error_rate_percent"] = round((fail_cnt / total) * 100.0, 2) if total else 0.0
        if "endpoints" not in raw and raw.get("cases"):
            grouped: dict[str, list[dict[str, Any]]] = {}
            for item in raw["cases"]:
                grouped.setdefault(item["profile"], []).append(item)
            endpoints = {}
            for prof, grp in grouped.items():
                lats = sorted(float(x.get("latency_ms", 0.0) or 0.0) for x in grp)
                ok_g = sum(1 for x in grp if x.get("status") == "PASSED")
                fail_g = len(grp) - ok_g
                n_g = len(grp)
                p95_i = min(n_g - 1, max(0, int(0.95 * (n_g - 1))))
                p99_i = min(n_g - 1, max(0, int(0.99 * (n_g - 1))))
                med_val = lats[n_g // 2] if n_g % 2 == 1 else (lats[n_g // 2 - 1] + lats[n_g // 2]) / 2.0
                endpoints[prof] = {
                    "count": n_g,
                    "success_count": ok_g,
                    "failure_count": fail_g,
                    "avg_ms": round(sum(lats) / n_g, 3),
                    "median_ms": round(med_val, 3),
                    "p95_ms": round(lats[p95_i], 3),
                    "p99_ms": round(lats[p99_i], 3),
                    "error_rate_percent": round((fail_g / n_g) * 100.0, 2),
                }
            raw["endpoints"] = endpoints
    else:
        fail_cnt = int(raw.get("failure_count", 0) or 0)
        ok_cnt = int(raw.get("success_count", 0) or 0)
        total = int(raw.get("request_count", 0) or 0)

    status = "PASSED" if (total > 0 and fail_cnt == 0) else "FAILED"
    rec = _make_record(
        name=f"Local WSGI Concurrency Load Suite ({total} cases, c={raw.get('concurrency', 1)})",
        suite="Load Test",
        status=status,
        duration_s=float(raw.get("wall_seconds", 0.0) or 0.0),
        expected=f"{total} requests with 0 failures",
        actual=(
            f"{ok_cnt}/{total} ok | Avg={raw.get('avg_response_ms')} ms | Median={raw.get('median_response_ms')} ms | "
            f"P95={raw.get('p95_response_ms')} ms | P99={raw.get('p99_response_ms')} ms | "
            f"RPS={raw.get('throughput_rps')} | Error={raw.get('error_rate_percent')}%"
        ),
        failure_reason="" if status == "PASSED" else f"{fail_cnt} requests failed ({raw.get('error_rate_percent')}%)",
        reference=path.name,
    )
    return raw, [rec]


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
    rng = f"{col_letter}{start_row}:{col_letter}{end_row}"
    rules = [
        ("PASSED", GREEN_FILL, GREEN_FONT),
        ("SUCCESS", GREEN_FILL, GREEN_FONT),
        ("FAILED", RED_FILL, RED_FONT),
        ("FAILURE", RED_FILL, RED_FONT),
        ("ERROR", RED_FILL, RED_FONT),
        ("SKIPPED", YELLOW_FILL, YELLOW_FONT),
        ("NOT EXECUTED", GREY_FILL, GREY_FONT),
    ]
    for label, fill, font in rules:
        ws.conditional_formatting.add(
            rng, CellIsRule(operator="equal", formula=[f'"{label}"'], fill=fill, font=font)
        )


def _style_cell(cell, row_offset: int, align: str = "left", num_format: str | None = None) -> None:
    cell.font = BODY_FONT
    if row_offset % 2 == 1:
        cell.fill = ALT_ROW_FILL
    cell.border = THIN_BORDER
    cell.alignment = Alignment(horizontal=align, vertical="center", wrap_text=True)
    if num_format:
        cell.number_format = num_format

    val = str(cell.value or "").upper()
    if val in ("PASSED", "SUCCESS"):
        cell.fill = GREEN_FILL
        cell.font = GREEN_FONT
    elif val in ("FAILED", "FAILURE", "ERROR"):
        cell.fill = RED_FILL
        cell.font = RED_FONT
    elif val == "SKIPPED":
        cell.fill = YELLOW_FILL
        cell.font = YELLOW_FONT
    elif val == "NOT EXECUTED":
        cell.fill = GREY_FILL
        cell.font = GREY_FONT


def _autosize_columns(ws, min_width: int = 12, max_width: int = 48) -> None:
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


def _write_standard_sheet(
    wb: Workbook,
    sheet_title: str,
    banner_title: str,
    banner_sub: str,
    records: list[dict[str, Any]],
    empty_note: str,
) -> int:
    ws = wb.create_sheet(sheet_title)
    _style_banner(ws, banner_title, banner_sub, len(STANDARD_HEADERS))
    _write_table_headers(ws, 4, STANDARD_HEADERS)

    effective_rows = records if records else [_not_executed_row(sheet_title, sheet_title, empty_note, "N/A")]
    for i, rec in enumerate(effective_rows):
        r = 5 + i
        vals = [
            rec["name"],
            rec["suite"],
            rec["status"],
            rec["duration_s"],
            rec["expected"],
            rec["actual"],
            rec["failure_reason"],
            rec["reference"],
        ]
        for col_i, val in enumerate(vals, 1):
            cell = ws.cell(row=r, column=col_i, value=val)
            align = "center" if col_i in (3, 4) else "left"
            fmt = "0.0000" if col_i == 4 else None
            _style_cell(cell, i, align=align, num_format=fmt)

    end_row = 5 + len(effective_rows) - 1
    ws.freeze_panes = "A5"
    ws.auto_filter.ref = f"A4:H{end_row}"
    _apply_status_cf(ws, "C", 5, end_row)
    return end_row


def generate_reports(
    *,
    pytest_xml: Path | None,
    vitest_json: Path | None,
    android_xmls: list[Path],
    appium_json: Path | None,
    e2e_json: Path | None,
    selenium_js_json: Path | None = None,
    security_json: Path | None,
    sast_json: Path | None,
    dast_json: Path | None,
    load_json: Path | None,
    build_json: Path | None,
    job_statuses: dict[str, str],
    repository: str,
    branch: str,
    commit_sha: str,
    run_id: str,
    output_dir: Path,
) -> dict[str, Any]:
    run_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    backend_cases, security_pytests = parse_junit_xml(pytest_xml, suite_label="Backend Pytest")
    frontend_cases = parse_vitest_json(vitest_json)
    android_cases: list[dict[str, Any]] = []
    for ax in android_xmls:
        cases, _ = parse_junit_xml(ax, suite_label="Android Gradle Unit")
        android_cases.extend(cases)

    appium_cases = parse_appium_json(appium_json)
    selenium_cases = parse_e2e_and_selenium(e2e_json, selenium_js_json)
    security_cases = parse_security_policy_json(security_json, security_pytests)
    sast_cases = parse_sast_json(sast_json)
    dast_cases = parse_dast_json(dast_json)
    load_raw, load_cases = parse_load_json(load_json)
    build_cases = parse_build_json(build_json)

    # Inject honest NOT EXECUTED or FAILED record when a required upstream CI job crashed with 0 outputs
    def _ensure_suite_presence(cases: list[dict[str, Any]], label: str, job_key: str) -> list[dict[str, Any]]:
        if cases:
            return cases
        st = str(job_statuses.get(job_key, "not_reported")).lower()
        if st in ("failure", "cancelled", "timed_out"):
            return [
                _make_record(
                    name=f"{label} CI Job Execution",
                    suite=label,
                    status="FAILED",
                    duration_s=0.0,
                    expected=f"CI job '{job_key}' completes and produces test artifacts",
                    actual=f"CI job '{job_key}' exited with status={st} before publishing results",
                    failure_reason=f"Upstream CI job '{job_key}' failed ({st})",
                    reference=f"github-run:{run_id}/{job_key}",
                )
            ]
        return [
            _not_executed_row(
                f"{label} Suite",
                label,
                f"No report artifact provided for '{label}' (job status: {st}).",
                f"{job_key}-artifact",
            )
        ]

    backend_cases = _ensure_suite_presence(backend_cases, "Backend Tests", "backend")
    frontend_cases = _ensure_suite_presence(frontend_cases, "Frontend Tests", "frontend")
    android_cases = _ensure_suite_presence(android_cases, "Android Tests", "android")
    security_cases = _ensure_suite_presence(security_cases, "Security Tests", "security")
    sast_cases = _ensure_suite_presence(sast_cases, "SAST Results", "sast")
    dast_cases = _ensure_suite_presence(dast_cases, "DAST Results", "dast")
    build_cases = _ensure_suite_presence(build_cases, "Build Results", "build")

    all_sheets_data: list[tuple[str, str, list[dict[str, Any]]]] = [
        ("Backend Tests", "backend", backend_cases),
        ("Frontend Tests", "frontend", frontend_cases),
        ("Android Tests", "android", android_cases),
        ("Appium Tests", "appium", appium_cases),
        ("Selenium Tests", "e2e", selenium_cases),
        ("Security Tests", "security", security_cases),
        ("SAST Results", "sast", sast_cases),
        ("DAST Results", "dast", dast_cases),
        ("Load Test Results", "load", load_cases),
        ("Build Results", "build", build_cases),
    ]

    def _tally(rows: list[dict[str, Any]]) -> dict[str, int]:
        return {
            "total": len(rows),
            "passed": sum(1 for r in rows if r["status"] == "PASSED"),
            "failed": sum(1 for r in rows if r["status"] in ("FAILED", "ERROR")),
            "skipped": sum(1 for r in rows if r["status"] == "SKIPPED"),
            "not_executed": sum(1 for r in rows if r["status"] == "NOT EXECUTED"),
        }

    suite_tallies = {title: _tally(rows) for title, _, rows in all_sheets_data}

    all_records = [r for _, _, rows in all_sheets_data for r in rows]
    failed_records = [r for r in all_records if r["status"] in ("FAILED", "ERROR")]
    skipped_records = [r for r in all_records if r["status"] == "SKIPPED"]

    tot_all = len(all_records)
    tot_passed = sum(1 for r in all_records if r["status"] == "PASSED")
    tot_failed = len(failed_records)
    tot_skipped = len(skipped_records)
    tot_not_exec = sum(1 for r in all_records if r["status"] == "NOT EXECUTED")
    executed_denom = tot_passed + tot_failed + tot_skipped
    pass_pct = round((tot_passed / executed_denom) * 100.0, 2) if executed_denom > 0 else 0.0

    # Truthful workflow status gate
    bad_ci_jobs = {k: v for k, v in job_statuses.items() if str(v).lower() in ("failure", "cancelled", "timed_out")}
    load_failed = int(load_raw.get("failure_count", 0) or 0) if load_raw.get("executed") else 0
    overall_status = (
        "PASSED"
        if (tot_passed > 0 and tot_failed == 0 and load_failed == 0 and not bad_ci_jobs)
        else "FAILED"
    )

    wb = Workbook()
    ws_exec = wb.active
    ws_exec.title = "Executive Summary"

    # Write individual detail sheets first so end_rows are known for exact Executive Summary COUNTIF formulas
    sheet_end_rows: dict[str, int] = {}
    sheet_specs = [
        ("Backend Tests", "PolyDrug AI — Backend Pytest Suite (API, 7 Models ML Parity, Quotas, Storage)", f"Source: {pytest_xml.name if pytest_xml else 'N/A'} | Run: {run_utc}", backend_cases),
        ("Frontend Tests", "PolyDrug AI — React Vitest Unit & Component Suite", f"Source: {vitest_json.name if vitest_json else 'N/A'} | Run: {run_utc}", frontend_cases),
        ("Android Tests", "PolyDrug AI — Native Kotlin Android Gradle Unit Tests", f"Variant: debugUnitTest | Run: {run_utc}", android_cases),
        ("Appium Tests", "PolyDrug AI — Native Android Appium UI Automation Suite", "Marked NOT EXECUTED cleanly when emulator/Appium device server is absent", appium_cases),
        ("Selenium Tests", "PolyDrug AI — Browser E2E Automation (Playwright Chromium + Selenium Status)", "Playwright Chromium runs functional browser E2E; Selenium WebDriver Grid tracked honestly", selenium_cases),
        ("Security Tests", "PolyDrug AI — Security Policy, RBAC, Firestore Rules & Isolation Suite", "Firestore rules AST, Supabase ACL isolation & Pytest security assertions", security_cases),
        ("SAST Results", "PolyDrug AI — Static Application Security Testing (Bandit, Audits, XSS & Hygiene)", "Static source, dependency CVEs, Git index & production bundle scans", sast_cases),
        ("DAST Results", "PolyDrug AI — Dynamic Local API Security Probes (Isolated Flask WSGI)", "10 active HTTP attack probes (never executed against production hosting)", dast_cases),
    ]
    for title, b_title, b_sub, rows in sheet_specs:
        sheet_end_rows[title] = _write_standard_sheet(wb, title, b_title, b_sub, rows, f"No records for {title}")

    # Sheet 10 — Load Test Results (rich latency/throughput + status column H for COUNTIF)
    ws_load = wb.create_sheet("Load Test Results")
    _style_banner(
        ws_load,
        "PolyDrug AI — Controlled Local Load & Latency Benchmark",
        "Isolated local WSGI concurrency benchmark (never targets live Render/Netlify)",
        10,
    )
    _write_table_headers(
        ws_load,
        4,
        [
            "Scope / Endpoint",
            "Request Count",
            "Success Count",
            "Failure Count",
            "Average (ms)",
            "Median (ms)",
            "P95 (ms)",
            "P99 (ms)",
            "Throughput (RPS)",
            "Status / Error (%)",
        ],
    )
    if load_raw.get("executed"):
        status_word = "PASSED" if int(load_raw.get("failure_count", 0) or 0) == 0 else "FAILED"
        overall_load_row = [
            f"Overall ({load_raw.get('target', 'local')}, c={load_raw.get('concurrency', 1)})",
            load_raw.get("request_count", 0),
            load_raw.get("success_count", 0),
            load_raw.get("failure_count", 0),
            load_raw.get("avg_response_ms", 0.0),
            load_raw.get("median_response_ms", 0.0),
            load_raw.get("p95_response_ms", 0.0),
            load_raw.get("p99_response_ms", 0.0),
            load_raw.get("throughput_rps", 0.0),
            status_word,
        ]
        for col_i, val in enumerate(overall_load_row, 1):
            c = ws_load.cell(row=5, column=col_i, value=val)
            _style_cell(c, 0, align="left" if col_i == 1 else "center", num_format="0.00" if col_i in (5, 6, 7, 8, 9) else None)
            if col_i == 1:
                c.font = BOLD_FONT

        ep_idx = 1
        for ep, st in sorted((load_raw.get("endpoints") or {}).items()):
            r = 5 + ep_idx
            err_p = st.get("error_rate_percent", 0.0)
            row_vals = [
                ep,
                st.get("count", 0),
                st.get("success_count", st.get("count", 0)),
                st.get("failure_count", 0),
                st.get("avg_ms", 0.0),
                st.get("median_ms", 0.0),
                st.get("p95_ms", 0.0),
                st.get("p99_ms", 0.0),
                "N/A",
                f"{err_p}% err",
            ]
            for col_i, val in enumerate(row_vals, 1):
                c = ws_load.cell(row=r, column=col_i, value=val)
                _style_cell(c, ep_idx, align="left" if col_i == 1 else "center", num_format="0.00" if isinstance(val, float) else None)
            ep_idx += 1
        load_end = 4 + ep_idx
    else:
        c = ws_load.cell(row=5, column=1, value="Controlled Local Load Benchmark")
        _style_cell(c, 0, "left")
        c2 = ws_load.cell(row=5, column=10, value="NOT EXECUTED")
        _style_cell(c2, 0, "center")
        for col_i in range(2, 10):
            _style_cell(ws_load.cell(row=5, column=col_i, value="-"), 0, "center")
        load_end = 5
    ws_load.freeze_panes = "A5"
    ws_load.auto_filter.ref = f"A4:J{load_end}"
    _apply_status_cf(ws_load, "J", 5, 5)
    sheet_end_rows["Load Test Results"] = 5  # Row 5 summarizes load outcome cleanly

    # Sheet 11 — Build Results
    sheet_end_rows["Build Results"] = _write_standard_sheet(
        wb,
        "Build Results",
        "PolyDrug AI — Build & Artifact Compilation Verification",
        f"Backend ML Engine (7 models), Vite Production Bundle & Android APK | Run: {run_utc}",
        build_cases,
        "No build results recorded",
    )

    # Sheet 12 — Failed Tests
    _write_standard_sheet(
        wb,
        "Failed Tests",
        "PolyDrug AI — Consolidated Failed & Errored Tests",
        f"Total Failed/Errored: {tot_failed}",
        failed_records
        if failed_records
        else [
            _make_record(
                name="Zero Failed or Errored Tests",
                suite="All Executed Suites",
                status="PASSED",
                duration_s=0.0,
                expected="Zero failed tests",
                actual="All executed tests passed without errors or exceptions",
                failure_reason="",
                reference=f"github-run:{run_id}",
            )
        ],
        "Zero failures",
    )

    # Sheet 13 — Skipped Tests
    _write_standard_sheet(
        wb,
        "Skipped Tests",
        "PolyDrug AI — Consolidated Skipped Checks",
        f"Total Explicitly Skipped Assertions: {tot_skipped}",
        skipped_records
        if skipped_records
        else [
            _make_record(
                name="Zero Explicitly Skipped Tests",
                suite="All Executed Suites",
                status="PASSED",
                duration_s=0.0,
                expected="Zero skipped tests inside executed suites",
                actual="See Appium/Selenium/Build sheets for infrastructure items marked NOT EXECUTED cleanly",
                failure_reason="",
                reference=f"github-run:{run_id}",
            )
        ],
        "Zero skipped tests",
    )

    # Now populate Sheet 1 — Executive Summary cleanly
    _style_banner(
        ws_exec,
        "PolyDrug AI — Complete Automated Verification & QA Executive Summary",
        "Intelligent Polymer-Drug Conjugate Analytics and Controlled Drug Release Prediction System",
        8,
    )
    _write_table_headers(ws_exec, 4, ["Metadata Field", "Value", "Aggregate Metric", "Excel Formula Value", "CI Job", "CI Status", "Notes", ""])
    ws_exec.merge_cells("G4:H4")

    meta_rows = [
        ("Project Name", "PolyDrug AI"),
        ("Repository", repository),
        ("Branch", branch),
        ("Commit SHA", commit_sha),
        ("Workflow Run", run_id),
        ("Date/Time (UTC)", run_utc),
        ("Overall Workflow Status", overall_status),
    ]
    metric_rows = [
        ("Total Tests", "=SUM(B15:B24)"),
        ("Passed", "=SUM(C15:C24)"),
        ("Failed", "=SUM(D15:D24)"),
        ("Skipped", "=SUM(E15:E24)"),
        ("Not Executed", "=SUM(F15:F24)"),
        ("Pass Percentage", "=IF((D6+D7+D8)>0, D6/(D6+D7+D8), 0)"),
        ("Executed Pass Check", '=IF(AND(D6>0, D7=0), "PASS GATE MET", "CHECK FAILURES")'),
    ]
    ci_display = [
        ("backend", job_statuses.get("backend", "local"), "Pytest API + 7 ML Models"),
        ("frontend", job_statuses.get("frontend", "local"), "Vitest + Vite Production Build"),
        ("android", job_statuses.get("android", "local"), "Gradle Unit Tests + Debug APK"),
        ("security", job_statuses.get("security", "local"), "Policy + SAST + DAST Probes"),
        ("e2e", job_statuses.get("e2e", "local"), "Playwright Chromium Browser E2E"),
        ("load", job_statuses.get("load", "local"), "Controlled Local WSGI Benchmark"),
        ("build", job_statuses.get("build", "local"), "Bundle, APK & ML Artifacts"),
    ]

    for i in range(7):
        r = 5 + i
        ml, mv = meta_rows[i]
        al, av = metric_rows[i]
        ck, cst, cnote = ci_display[i]
        ws_exec.merge_cells(start_row=r, start_column=7, end_row=r, end_column=8)
        vals = [ml, mv, al, av, ck, str(cst).upper(), cnote]
        for col_i, val in enumerate(vals, 1):
            c = ws_exec.cell(row=r, column=col_i, value=val)
            fmt = "0.0%" if al == "Pass Percentage" and col_i == 4 else ("0" if col_i == 4 and str(val).startswith("=") else None)
            align = "center" if col_i in (4, 6) else "left"
            _style_cell(c, i, align=align, num_format=fmt)
            if col_i in (1, 3):
                c.font = BOLD_FONT
        ws_exec.cell(row=r, column=8).border = THIN_BORDER

    _apply_status_cf(ws_exec, "B", 11, 11)
    _apply_status_cf(ws_exec, "F", 5, 11)

    ws_exec.merge_cells("A13:H13")
    sec_hdr = ws_exec.cell(row=13, column=1, value="Suite Breakdown Table (Dynamic Formulas Linked to Individual Sheets)")
    sec_hdr.font = BOLD_FONT
    sec_hdr.alignment = Alignment(horizontal="left", vertical="center")
    _write_table_headers(ws_exec, 14, ["Test Suite", "Total", "Passed", "Failed", "Skipped", "Not Executed", "Pass % (Executed)", "Evidence Sheet"])

    for idx, (sheet_name, job_key, rows) in enumerate(all_sheets_data):
        r = 15 + idx
        end_r = sheet_end_rows[sheet_name]
        status_col = "J" if sheet_name == "Load Test Results" else "C"
        start_r = 5
        rng = f"'{sheet_name}'!{status_col}{start_r}:{status_col}{end_r}"
        f_passed = f'=COUNTIF({rng},"PASSED")'
        f_failed = f'=COUNTIF({rng},"FAILED")+COUNTIF({rng},"ERROR")'
        f_skipped = f'=COUNTIF({rng},"SKIPPED")'
        f_not_exec = f'=COUNTIF({rng},"NOT EXECUTED")'
        f_total = f"=SUM(C{r}:F{r})"
        f_pct = f"=IF((C{r}+D{r}+E{r})>0, C{r}/(C{r}+D{r}+E{r}), 0)"
        row_vals = [sheet_name, f_total, f_passed, f_failed, f_skipped, f_not_exec, f_pct, f"Sheet: {sheet_name}"]
        for col_i, val in enumerate(row_vals, 1):
            c = ws_exec.cell(row=r, column=col_i, value=val)
            fmt = "0.0%" if col_i == 7 else ("0" if col_i in (2, 3, 4, 5, 6) else None)
            align = "center" if 2 <= col_i <= 7 else "left"
            _style_cell(c, idx, align=align, num_format=fmt)
            if col_i == 1:
                c.font = BOLD_FONT

    # Charts on Executive Summary
    bar = BarChart()
    bar.title = "Suite Outcomes — Passed vs Failed vs Not Executed"
    bar.y_axis.title = "Records"
    bar.add_data(Reference(ws_exec, min_col=3, min_row=14, max_col=4, max_row=24), titles_from_data=True)
    bar.add_data(Reference(ws_exec, min_col=6, min_row=14, max_col=6, max_row=24), titles_from_data=True)
    bar.set_categories(Reference(ws_exec, min_col=1, min_row=15, max_row=24))
    bar.width = 18
    bar.height = 9
    ws_exec.add_chart(bar, "A27")

    pie = PieChart()
    pie.title = "Overall Outcome Breakdown"
    pie.add_data(Reference(ws_exec, min_col=4, min_row=6, max_row=9), titles_from_data=False)
    pie.set_categories(Reference(ws_exec, min_col=3, min_row=6, max_row=9))
    pie.width = 12
    pie.height = 9
    ws_exec.add_chart(pie, "F27")

    for ws in wb.worksheets:
        _autosize_columns(ws)

    output_dir.mkdir(parents=True, exist_ok=True)
    xlsx_path = output_dir / "PolyDrugAI_Complete_Test_Report.xlsx"
    json_path = output_dir / "PolyDrugAI_Complete_Test_Report.json"
    md_path = output_dir / "PolyDrugAI_Complete_Test_Report.md"

    wb.save(xlsx_path)

    payload = {
        "project_name": "PolyDrug AI",
        "repository": repository,
        "branch": branch,
        "commit_sha": commit_sha,
        "workflow_run_id": run_id,
        "run_utc": run_utc,
        "overall_status": overall_status,
        "job_statuses": job_statuses,
        "totals": {
            "total": tot_all,
            "passed": tot_passed,
            "failed": tot_failed,
            "skipped": tot_skipped,
            "not_executed": tot_not_exec,
            "pass_percentage": pass_pct,
        },
        "suites": suite_tallies,
        "load_test": load_raw,
        "failed_tests": failed_records,
        "skipped_tests": skipped_records,
        "records": {title: rows for title, _, rows in all_sheets_data},
    }
    json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    md = [
        "# PolyDrug AI — Complete Automated Verification & Test Report",
        "",
        f"- **Repository:** `{repository}` (`{branch}` @ `{commit_sha}`)",
        f"- **Workflow Run:** `{run_id}` | **Generated (UTC):** {run_utc}",
        f"- **Overall Workflow Status:** **{overall_status}**",
        "",
        "## Executive Totals",
        "",
        "| Metric | Value |",
        "|---|---:|",
        f"| Total Test Records | {tot_all} |",
        f"| Passed | {tot_passed} |",
        f"| Failed | {tot_failed} |",
        f"| Skipped | {tot_skipped} |",
        f"| Not Executed | {tot_not_exec} |",
        f"| Pass Percentage (of Executed) | {pass_pct:.2f}% |",
        "",
        "## Suite Summary",
        "",
        "| Suite | Total | Passed | Failed | Skipped | Not Executed |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for title, tally in suite_tallies.items():
        md.append(f"| {title} | {tally['total']} | {tally['passed']} | {tally['failed']} | {tally['skipped']} | {tally['not_executed']} |")

    md.extend(["", "## Controlled Local Load Benchmark", ""])
    if load_raw.get("executed"):
        md.extend([
            f"- **Target:** `{load_raw.get('target')}` (`concurrency={load_raw.get('concurrency')}`)",
            f"- **Requests:** {load_raw.get('request_count')} ({load_raw.get('success_count')} ok, {load_raw.get('failure_count')} failed, {load_raw.get('error_rate_percent')}% err)",
            f"- **Latency (ms):** Avg `{load_raw.get('avg_response_ms')}` | Median `{load_raw.get('median_response_ms')}` | P95 `{load_raw.get('p95_response_ms')}` | P99 `{load_raw.get('p99_response_ms')}`",
            f"- **Throughput:** `{load_raw.get('throughput_rps')} RPS`",
        ])
    else:
        md.append("- Status: NOT EXECUTED")

    md.extend(["", "## Failed Tests", ""])
    if failed_records:
        for fr in failed_records:
            md.append(f"- **[{fr['suite']}] `{fr['name']}`:** {fr['failure_reason'] or fr['actual']}")
    else:
        md.append("- Zero failed or errored tests.")

    md.extend(["", "## Infrastructure Items Marked NOT EXECUTED (Honest Reporting)", ""])
    not_exec_rows = [r for r in all_records if r["status"] == "NOT EXECUTED"]
    if not_exec_rows:
        for nr in not_exec_rows:
            md.append(f"- **[{nr['suite']}] `{nr['name']}`:** {nr['actual']}")
    else:
        md.append("- None.")

    md_path.write_text("\n".join(md) + "\n", encoding="utf-8")
    return payload


def _parse_job_statuses(items: list[str]) -> dict[str, str]:
    parsed: dict[str, str] = {}
    for item in items:
        if "=" in item:
            k, v = item.split("=", 1)
            parsed[k.strip()] = v.strip()
    return parsed


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate PolyDrugAI_Complete_Test_Report (.xlsx, .json, .md).")
    parser.add_argument("--pytest-xml", type=Path, default=None)
    parser.add_argument("--vitest-json", type=Path, default=None)
    parser.add_argument("--android-xml", type=Path, action="append", default=[])
    parser.add_argument("--appium-json", type=Path, default=None)
    parser.add_argument("--e2e-json", type=Path, default=None)
    parser.add_argument("--selenium-js-json", type=Path, default=None)
    parser.add_argument("--security-json", type=Path, default=None)
    parser.add_argument("--sast-json", type=Path, default=None)
    parser.add_argument("--dast-json", type=Path, default=None)
    parser.add_argument("--load-json", type=Path, default=None)
    parser.add_argument("--build-json", type=Path, default=None)
    parser.add_argument("--job-status", action="append", default=[])
    parser.add_argument("--repository", type=str, default="AKAVYASREE68/PolyDrugAI")
    parser.add_argument("--branch", type=str, default="main")
    parser.add_argument("--commit-sha", type=str, default="local")
    parser.add_argument("--run-id", type=str, default="local")
    parser.add_argument("--output-dir", type=Path, default=Path("test-results/complete"))
    args = parser.parse_args()

    res = generate_reports(
        pytest_xml=args.pytest_xml,
        vitest_json=args.vitest_json,
        android_xmls=args.android_xml,
        appium_json=args.appium_json,
        e2e_json=args.e2e_json,
        selenium_js_json=args.selenium_js_json,
        security_json=args.security_json,
        sast_json=args.sast_json,
        dast_json=args.dast_json,
        load_json=args.load_json,
        build_json=args.build_json,
        job_statuses=_parse_job_statuses(args.job_status),
        repository=args.repository,
        branch=args.branch,
        commit_sha=args.commit_sha,
        run_id=args.run_id,
        output_dir=args.output_dir,
    )
    print(
        f"Generated PolyDrugAI_Complete_Test_Report -> overall_status={res['overall_status']} "
        f"({res['totals']['passed']} passed, {res['totals']['failed']} failed, "
        f"{res['totals']['skipped']} skipped, {res['totals']['not_executed']} not executed)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
