"""Multi-format Appium QA report generator: HTML, Excel (.xlsx), PDF (.pdf), JUnit XML, and JSON."""

from __future__ import annotations
import base64
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
import html
import json
import os
from pathlib import Path
import tempfile
from typing import Any
import xml.etree.ElementTree as ET

os.environ.setdefault("MPLCONFIGDIR", str(Path(tempfile.gettempdir()) / "polydrug_mplconfig"))

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
import matplotlib

matplotlib.use("Agg")
from matplotlib.backends.backend_pdf import PdfPages
import matplotlib.pyplot as plt


@dataclass
class TestRecord:
    test_id: str
    category: str
    description: str
    expected_result: str
    actual_result: str
    status: str  # PASS, FAIL, SKIP
    duration_sec: float
    screenshot_path: str = ""
    root_cause: str = ""
    nodeid: str = ""
    timestamp_utc: str = field(default_factory=lambda: datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"))


def classify_root_cause(error_text: str) -> str:
    """Categorize real failure messages cleanly for QA triage without masking defects."""
    if not error_text:
        return "None"
    low = error_text.lower()
    if "no such element" in low or "timeoutexception" in low or "did not become visible" in low:
        return "Locator / UI Timing Mismatch: Compose testTag or expected screen state was not visible within explicit wait."
    if "connection" in low or "5000" in low or "4723" in low or "max retries" in low:
        return "Connectivity / Service Failure: Backend (:5000) or Appium (:4723) connection dropped."
    if "assertionerror" in low or "assert " in low:
        return "Functional / Domain Assertion Failure: Observed app behavior diverged from expected assertion."
    if "adb" in low or "uiautomator2" in low:
        return "Device / UiAutomator2 Infrastructure Error: Emulator or ADB instrumentation failed."
    return "Unhandled Exception / Runtime Error: Inspect stacktrace and attached failure logcat/screenshot."


def compute_summary(records: list[TestRecord]) -> dict[str, Any]:
    total = len(records)
    passed = sum(1 for r in records if r.status == "PASS")
    failed = sum(1 for r in records if r.status == "FAIL")
    skipped = sum(1 for r in records if r.status == "SKIP")
    executed = passed + failed
    pass_rate_executed = round((passed / executed) * 100.0, 2) if executed else 0.0
    pass_rate_total = round((passed / total) * 100.0, 2) if total else 0.0
    total_duration = round(sum(r.duration_sec for r in records), 2)

    by_category: dict[str, dict[str, int]] = {}
    for rec in records:
        bucket = by_category.setdefault(rec.category, {"total": 0, "PASS": 0, "FAIL": 0, "SKIP": 0})
        bucket["total"] += 1
        bucket[rec.status] = bucket.get(rec.status, 0) + 1

    return {
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
        "total": total,
        "executed": executed,
        "passed": passed,
        "failed": failed,
        "skipped": skipped,
        "pass_rate_executed_pct": pass_rate_executed,
        "pass_rate_total_pct": pass_rate_total,
        "total_duration_sec": total_duration,
        "categories": by_category,
    }


def write_json_report(records: list[TestRecord], summary: dict[str, Any], env_meta: dict[str, Any], out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "summary": summary,
        "environment": env_meta,
        "results": [asdict(r) for r in records],
    }
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def write_junit_xml_report(records: list[TestRecord], summary: dict[str, Any], out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    suite = ET.Element(
        "testsuite",
        attrib={
            "name": "PolyDrugAI_Appium_Android_Pytest_POM",
            "tests": str(summary["total"]),
            "failures": str(summary["failed"]),
            "skipped": str(summary["skipped"]),
            "time": f"{summary['total_duration_sec']:.3f}",
            "timestamp": summary["generated_at_utc"],
        },
    )
    for rec in records:
        tc = ET.SubElement(
            suite,
            "testcase",
            attrib={
                "classname": f"mobile.{rec.category.replace(' ', '_')}",
                "name": f"{rec.test_id}: {rec.description}",
                "time": f"{rec.duration_sec:.3f}",
            },
        )
        if rec.status == "FAIL":
            fail = ET.SubElement(tc, "failure", attrib={"message": rec.root_cause or "Test failed"})
            fail.text = f"Expected: {rec.expected_result}\nActual: {rec.actual_result}\nScreenshot: {rec.screenshot_path}"
        elif rec.status == "SKIP":
            sk = ET.SubElement(tc, "skipped", attrib={"message": rec.actual_result})
            sk.text = rec.actual_result
    tree = ET.ElementTree(suite)
    ET.indent(tree, space="  ")
    tree.write(out_path, encoding="utf-8", xml_declaration=True)


def write_excel_report(records: list[TestRecord], summary: dict[str, Any], env_meta: dict[str, Any], out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    wb = openpyxl.Workbook()

    navy = PatternFill("solid", fgColor="0B1E38")
    teal_sub = PatternFill("solid", fgColor="103252")
    pass_fill = PatternFill("solid", fgColor="D1FAE5")
    fail_fill = PatternFill("solid", fgColor="FEE2E2")
    skip_fill = PatternFill("solid", fgColor="FEF3C7")
    zebra = PatternFill("solid", fgColor="F8FAFC")
    white_bold = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    title_font = Font(name="Calibri", size=15, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=10, color="0F172A")
    bold_font = Font(name="Calibri", size=10, bold=True, color="0F172A")
    thin_border = Border(
        left=Side(style="thin", color="CBD5E1"),
        right=Side(style="thin", color="CBD5E1"),
        top=Side(style="thin", color="CBD5E1"),
        bottom=Side(style="thin", color="CBD5E1"),
    )

    # 1. Executive Summary
    ws_sum = wb.active
    ws_sum.title = "Executive Summary"
    ws_sum.merge_cells("A1:D1")
    ws_sum["A1"] = "PolyDrug AI — Appium Python Pytest UiAutomator2 QA Report"
    ws_sum["A1"].font = title_font
    ws_sum["A1"].fill = navy
    ws_sum["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_sum.row_dimensions[1].height = 30

    kpis = [
        ("Generated At", summary["generated_at_utc"]),
        ("Total Automated Specs", summary["total"]),
        ("Executed Tests", summary["executed"]),
        ("Passed", summary["passed"]),
        ("Failed", summary["failed"]),
        ("Skipped / Manual / N/A", summary["skipped"]),
        ("Executed Pass Percentage", f"{summary['pass_rate_executed_pct']}%"),
        ("Total Execution Duration (s)", summary["total_duration_sec"]),
        ("Target Application Package", env_meta.get("package_name", "com.polydrugai.app")),
        ("Launch Activity", env_meta.get("launch_activity", "com.polydrugai.app.MainActivity")),
        ("Target Device / Emulator", f"{env_meta.get('device_udid', 'N/A')} (Android {env_meta.get('android_version', '?')}, API {env_meta.get('api_level', '?')})"),
        ("APK Artifact", f"{env_meta.get('apk_path', 'N/A')} ({env_meta.get('apk_size_bytes', 0)} bytes)"),
    ]
    for r_idx, (k, v) in enumerate(kpis, start=3):
        c1 = ws_sum.cell(row=r_idx, column=1, value=k)
        c2 = ws_sum.cell(row=r_idx, column=2, value=str(v))
        c1.font = bold_font
        c2.font = body_font
        c1.border = thin_border
        c2.border = thin_border
        if k == "Passed":
            c2.fill = pass_fill
        elif k == "Failed" and summary["failed"] > 0:
            c2.fill = fail_fill
    ws_sum.column_dimensions["A"].width = 32
    ws_sum.column_dimensions["B"].width = 72

    # 2. Category Breakdown
    ws_cat = wb.create_sheet("Category Breakdown")
    cat_headers = ["Category", "Total", "Passed", "Failed", "Skipped", "Executed Pass %"]
    for col_i, h in enumerate(cat_headers, 1):
        cell = ws_cat.cell(row=1, column=col_i, value=h)
        cell.font = white_bold
        cell.fill = teal_sub
        cell.border = thin_border
    for row_i, (cat_name, st) in enumerate(summary["categories"].items(), start=2):
        exec_cnt = st["PASS"] + st["FAIL"]
        pct = f"{round((st['PASS'] / exec_cnt) * 100.0, 1)}%" if exec_cnt else "N/A (Manual/Skipped)"
        vals = [cat_name, st["total"], st["PASS"], st["FAIL"], st["SKIP"], pct]
        for col_i, val in enumerate(vals, 1):
            c = ws_cat.cell(row=row_i, column=col_i, value=val)
            c.font = body_font
            c.border = thin_border
            if row_i % 2 == 1:
                c.fill = zebra
    for col_i, width in enumerate([36, 10, 10, 10, 10, 22], 1):
        ws_cat.column_dimensions[get_column_letter(col_i)].width = width

    # 3. Detailed Test Cases
    ws_det = wb.create_sheet("Detailed Test Cases")
    det_headers = [
        "Test ID",
        "Category",
        "Description",
        "Expected Result",
        "Actual Result",
        "Status",
        "Duration (s)",
        "Screenshot Path",
        "Root Cause Analysis",
        "Timestamp",
    ]
    for col_i, h in enumerate(det_headers, 1):
        c = ws_det.cell(row=1, column=col_i, value=h)
        c.font = white_bold
        c.fill = navy
        c.border = thin_border
    ws_det.freeze_panes = "A2"

    for row_i, rec in enumerate(records, start=2):
        row_vals = [
            rec.test_id,
            rec.category,
            rec.description,
            rec.expected_result,
            rec.actual_result,
            rec.status,
            round(rec.duration_sec, 3),
            rec.screenshot_path or "None",
            rec.root_cause or "None",
            rec.timestamp_utc,
        ]
        for col_i, val in enumerate(row_vals, 1):
            c = ws_det.cell(row=row_i, column=col_i, value=val)
            c.font = bold_font if col_i in (1, 6) else body_font
            c.border = thin_border
            c.alignment = Alignment(wrap_text=True, vertical="top")
            if col_i == 6:
                c.fill = pass_fill if rec.status == "PASS" else (fail_fill if rec.status == "FAIL" else skip_fill)
            elif row_i % 2 == 1:
                c.fill = zebra
    for col_i, width in enumerate([16, 26, 44, 42, 46, 10, 13, 30, 38, 22], 1):
        ws_det.column_dimensions[get_column_letter(col_i)].width = width

    # 4. Failures & Manual Interventions
    ws_rca = wb.create_sheet("Failures & Manual Queue")
    for col_i, h in enumerate(["Test ID", "Status", "Actual Observation", "Root Cause Analysis", "Screenshot"], 1):
        c = ws_rca.cell(row=1, column=col_i, value=h)
        c.font = white_bold
        c.fill = teal_sub
        c.border = thin_border
    triage_rows = [r for r in records if r.status in ("FAIL", "SKIP")]
    if not triage_rows:
        ws_rca.cell(row=2, column=1, value="NONE")
        ws_rca.cell(row=2, column=2, value="CLEAN")
        ws_rca.cell(row=2, column=3, value="Zero failures or unexecuted skips.")
    else:
        for row_i, rec in enumerate(triage_rows, start=2):
            for col_i, val in enumerate([rec.test_id, rec.status, rec.actual_result, rec.root_cause, rec.screenshot_path or "N/A"], 1):
                c = ws_rca.cell(row=row_i, column=col_i, value=val)
                c.font = body_font
                c.border = thin_border
                c.alignment = Alignment(wrap_text=True, vertical="top")
    for col_i, width in enumerate([18, 12, 52, 48, 34], 1):
        ws_rca.column_dimensions[get_column_letter(col_i)].width = width

    wb.save(out_path)


def write_html_report(records: list[TestRecord], summary: dict[str, Any], env_meta: dict[str, Any], out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    rows_html: list[str] = []
    for rec in records:
        badge_cls = "pass" if rec.status == "PASS" else ("fail" if rec.status == "FAIL" else "skip")
        shot_cell = "None"
        if rec.screenshot_path and Path(rec.screenshot_path).is_file():
            try:
                b64 = base64.b64encode(Path(rec.screenshot_path).read_bytes()).decode("ascii")
                shot_cell = f'<a href="data:image/png;base64,{b64}" target="_blank">View PNG</a>'
            except Exception:
                shot_cell = html.escape(rec.screenshot_path)
        elif rec.screenshot_path:
            shot_cell = html.escape(rec.screenshot_path)

        rows_html.append(
            f"<tr data-status='{badge_cls}'>"
            f"<td><code>{html.escape(rec.test_id)}</code></td>"
            f"<td>{html.escape(rec.category)}</td>"
            f"<td>{html.escape(rec.description)}</td>"
            f"<td>{html.escape(rec.expected_result)}</td>"
            f"<td>{html.escape(rec.actual_result)}</td>"
            f"<td><span class='badge {badge_cls}'>{rec.status}</span></td>"
            f"<td>{rec.duration_sec:.2f}s</td>"
            f"<td>{shot_cell}</td>"
            f"<td>{html.escape(rec.root_cause or 'None')}</td>"
            f"</tr>"
        )

    cat_cards = "".join(
        f"<div class='cat-pill'><strong>{html.escape(c)}</strong><span>"
        f"{st['PASS']}/{st['total']} PASS · {st['FAIL']} FAIL · {st['SKIP']} SKIP</span></div>"
        for c, st in summary["categories"].items()
    )

    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>PolyDrug AI — Appium Android E2E QA Report</title>
<style>
  body {{ font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background:#071122; color:#e2e8f0; margin:0; padding:24px; }}
  h1 {{ color:#22d3ee; margin:0 0 6px; }}
  .sub {{ color:#94a3b8; margin-bottom:20px; font-size:14px; }}
  .kpis {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-bottom:20px; }}
  .kpi {{ background:#0f1f3a; border:1px solid #1e3a5f; border-radius:12px; padding:14px; }}
  .kpi .lbl {{ color:#94a3b8; font-size:12px; }}
  .kpi .val {{ font-size:24px; font-weight:700; color:#f8fafc; margin-top:4px; }}
  .cats {{ display:flex; flex-wrap:wrap; gap:10px; margin-bottom:20px; }}
  .cat-pill {{ background:#0f1f3a; border:1px solid #1e3a5f; border-radius:10px; padding:10px 14px; font-size:12px; display:flex; flex-direction:column; gap:3px; }}
  .cat-pill strong {{ color:#38bdf8; }}
  .env {{ background:#0f1f3a; border:1px solid #1e3a5f; border-radius:12px; padding:14px; margin-bottom:20px; font-size:13px; color:#cbd5e1; }}
  table {{ width:100%; border-collapse:collapse; background:#0b172c; border-radius:12px; overflow:hidden; font-size:12.5px; }}
  th {{ background:#11294d; color:#22d3ee; text-align:left; padding:10px; position:sticky; top:0; }}
  td {{ padding:9px 10px; border-bottom:1px solid #1e293b; vertical-align:top; }}
  tr:hover {{ background:#122444; }}
  .badge {{ padding:3px 8px; border-radius:999px; font-weight:700; font-size:11px; }}
  .pass {{ background:#064e3b; color:#6ee7b7; }}
  .fail {{ background:#7f1d1d; color:#fca5a5; }}
  .skip {{ background:#78350f; color:#fde68a; }}
  code {{ color:#a5f3fc; }}
  a {{ color:#38bdf8; }}
</style>
</head>
<body>
  <h1>PolyDrug AI — Mobile E2E QA Automation Report</h1>
  <div class="sub">Appium 2 + Python Pytest + UiAutomator2 + Page Object Model · Generated {html.escape(summary['generated_at_utc'])}</div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Total Specs</div><div class="val">{summary['total']}</div></div>
    <div class="kpi"><div class="lbl">Executed</div><div class="val">{summary['executed']}</div></div>
    <div class="kpi"><div class="lbl">Passed</div><div class="val" style="color:#34d399">{summary['passed']}</div></div>
    <div class="kpi"><div class="lbl">Failed</div><div class="val" style="color:#f87171">{summary['failed']}</div></div>
    <div class="kpi"><div class="lbl">Skipped / Manual / N/A</div><div class="val" style="color:#fbbf24">{summary['skipped']}</div></div>
    <div class="kpi"><div class="lbl">Executed Pass Rate</div><div class="val" style="color:#22d3ee">{summary['pass_rate_executed_pct']}%</div></div>
    <div class="kpi"><div class="lbl">Duration</div><div class="val">{summary['total_duration_sec']}s</div></div>
  </div>
  <div class="env">
    <strong>Device & APK Verification:</strong>
    Package <code>{html.escape(str(env_meta.get('package_name', '')))}</code> ·
    Activity <code>{html.escape(str(env_meta.get('launch_activity', '')))}</code> ·
    Device <code>{html.escape(str(env_meta.get('device_udid', 'N/A')))}</code> (Android {html.escape(str(env_meta.get('android_version', '?')))}, API {html.escape(str(env_meta.get('api_level', '?')))}) ·
    APK {html.escape(str(env_meta.get('apk_size_bytes', 0)))} bytes
  </div>
  <div class="cats">{cat_cards}</div>
  <table>
    <thead>
      <tr>
        <th>Test ID</th><th>Category</th><th>Description</th>
        <th>Expected Result</th><th>Actual Result</th><th>Status</th>
        <th>Duration</th><th>Screenshot</th><th>Root Cause Analysis</th>
      </tr>
    </thead>
    <tbody>
      {"".join(rows_html)}
    </tbody>
  </table>
</body>
</html>"""
    out_path.write_text(page, encoding="utf-8")


def write_pdf_report(records: list[TestRecord], summary: dict[str, Any], env_meta: dict[str, Any], out_path: Path) -> None:
    """Render clean multi-page landscape PDF QA report using Matplotlib PdfPages."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with PdfPages(out_path) as pdf:
        # Page 1: Executive Summary & Category Bar Chart
        fig = plt.figure(figsize=(11.69, 8.27))
        fig.patch.set_facecolor("#F8FAFC")
        fig.suptitle(
            "PolyDrug AI — Appium Python Pytest E2E Test Report",
            fontsize=17,
            fontweight="bold",
            color="#0B1E38",
            y=0.96,
        )
        fig.text(
            0.05,
            0.905,
            f"Generated: {summary['generated_at_utc']}   |   Package: {env_meta.get('package_name', 'com.polydrugai.app')}   |   "
            f"Device: {env_meta.get('device_udid', 'N/A')} (Android {env_meta.get('android_version', '?')}, API {env_meta.get('api_level', '?')})",
            fontsize=9.5,
            color="#334155",
        )
        fig.text(
            0.05,
            0.855,
            f"Total Specs: {summary['total']}    Executed: {summary['executed']}    Passed: {summary['passed']}    "
            f"Failed: {summary['failed']}    Skipped/Manual: {summary['skipped']}    "
            f"Executed Pass Rate: {summary['pass_rate_executed_pct']}%    Duration: {summary['total_duration_sec']}s",
            fontsize=11,
            fontweight="bold",
            color="#0F766E" if summary["failed"] == 0 else "#B91C1C",
        )

        ax = fig.add_axes([0.08, 0.14, 0.86, 0.65])
        cats = list(summary["categories"].keys())
        pass_vals = [summary["categories"][c]["PASS"] for c in cats]
        fail_vals = [summary["categories"][c]["FAIL"] for c in cats]
        skip_vals = [summary["categories"][c]["SKIP"] for c in cats]
        y_pos = list(range(len(cats)))
        ax.barh(y_pos, pass_vals, color="#10B981", label="PASS")
        ax.barh(y_pos, fail_vals, left=pass_vals, color="#EF4444", label="FAIL")
        left_s = [p + f for p, f in zip(pass_vals, fail_vals)]
        ax.barh(y_pos, skip_vals, left=left_s, color="#F59E0B", label="SKIP/MANUAL")
        ax.set_yticks(y_pos)
        ax.set_yticklabels(cats, fontsize=9)
        ax.invert_yaxis()
        ax.set_xlabel("Test Cases", fontsize=10)
        ax.set_title("Execution Outcome by Category", fontsize=12, fontweight="bold", color="#0B1E38")
        ax.legend(loc="lower right")
        ax.grid(axis="x", alpha=0.3)
        pdf.savefig(fig)
        plt.close(fig)

        # Paginated Detailed Test Results Tables (16 rows per page)
        chunk_size = 16
        for start in range(0, len(records), chunk_size):
            chunk = records[start : start + chunk_size]
            fig = plt.figure(figsize=(11.69, 8.27))
            ax = fig.add_axes([0.02, 0.04, 0.96, 0.88])
            ax.axis("off")
            page_num = (start // chunk_size) + 2
            fig.text(
                0.02,
                0.95,
                f"PolyDrug AI Test Execution Details (Page {page_num})",
                fontsize=12,
                fontweight="bold",
                color="#0B1E38",
            )
            table_rows = [
                [
                    r.test_id,
                    r.category[:22],
                    (r.description[:44] + "…") if len(r.description) > 45 else r.description,
                    (r.actual_result[:54] + "…") if len(r.actual_result) > 55 else r.actual_result,
                    r.status,
                    f"{r.duration_sec:.2f}s",
                    (r.root_cause[:34] + "…") if len(r.root_cause) > 35 else (r.root_cause or "None"),
                ]
                for r in chunk
            ]
            tbl = ax.table(
                cellText=table_rows,
                colLabels=["ID", "Category", "Description", "Actual Outcome", "Status", "Time", "Root Cause"],
                colWidths=[0.11, 0.14, 0.23, 0.27, 0.06, 0.06, 0.13],
                loc="upper center",
                cellLoc="left",
            )
            tbl.auto_set_font_size(False)
            tbl.set_fontsize(7.2)
            tbl.scale(1.0, 1.55)
            for (r_i, c_i), cell in tbl.get_celld().items():
                if r_i == 0:
                    cell.set_facecolor("#0B1E38")
                    cell.set_text_props(color="white", weight="bold")
                else:
                    st = chunk[r_i - 1].status
                    if c_i == 4:
                        cell.set_facecolor("#D1FAE5" if st == "PASS" else ("#FEE2E2" if st == "FAIL" else "#FEF3C7"))
                    elif r_i % 2 == 0:
                        cell.set_facecolor("#F8FAFC")
            pdf.savefig(fig)
            plt.close(fig)


def generate_all_reports(
    records: list[TestRecord],
    env_meta: dict[str, Any],
    reports_dir: Path,
) -> dict[str, Path]:
    summary = compute_summary(records)
    reports_dir.mkdir(parents=True, exist_ok=True)
    paths = {
        "json": reports_dir / "appium-pytest-results.json",
        "junit": reports_dir / "appium-pytest-junit.xml",
        "excel": reports_dir / "Appium_Pytest_E2E_Report.xlsx",
        "html": reports_dir / "Appium_Pytest_E2E_Report.html",
        "pdf": reports_dir / "Appium_Pytest_E2E_Report.pdf",
    }
    write_json_report(records, summary, env_meta, paths["json"])
    write_junit_xml_report(records, summary, paths["junit"])
    write_excel_report(records, summary, env_meta, paths["excel"])
    write_html_report(records, summary, env_meta, paths["html"])
    write_pdf_report(records, summary, env_meta, paths["pdf"])
    return paths
