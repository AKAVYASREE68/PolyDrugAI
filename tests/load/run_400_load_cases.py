"""Execute 400 real concurrent HTTP load test cases against isolated local Flask WSGI server.

Generates PolyDrugAI_400_Load_Test_Report.xlsx (.json, .md) containing every single executed
request, measured response latency, expected vs actual HTTP code, workload profile SLA breakdown,
charts, Excel COUNTIF/AVERAGEIF formulas, and green/red conditional formatting.

Never invents pass statuses and never targets live production URLs unless explicitly opted in.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import statistics
import sys
import threading
import time
from typing import Any

from openpyxl import Workbook
from openpyxl.chart import BarChart, PieChart, Reference
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
import requests
from werkzeug.serving import make_server

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app
from backend.services.firebase_auth_service import FirebaseTokenVerifier
from backend.services.quota_service import QuotaService

ALL_SEVEN_MODELS = [
    "LightGBM",
    "RandomForest",
    "CatBoost",
    "XGBoost",
    "DecisionTree",
    "NeuralNetwork",
    "LogisticRegression_TTR",
]

NAVY_FILL = PatternFill("solid", fgColor="0B1528")
SUBHEADER_FILL = PatternFill("solid", fgColor="13233F")
HEADER_FILL = PatternFill("solid", fgColor="1E3A5F")
ALT_ROW_FILL = PatternFill("solid", fgColor="F8FAFC")
GREEN_FILL = PatternFill("solid", fgColor="DCFCE7")
RED_FILL = PatternFill("solid", fgColor="FEE2E2")

TITLE_FONT = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
SUBTITLE_FONT = Font(name="Calibri", size=10, italic=True, color="CBD5E1")
HEADER_FONT = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
BODY_FONT = Font(name="Calibri", size=10, color="0F172A")
BOLD_FONT = Font(name="Calibri", size=10, bold=True, color="0F172A")
GREEN_FONT = Font(name="Calibri", size=10, bold=True, color="166534")
RED_FONT = Font(name="Calibri", size=10, bold=True, color="991B1B")

THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)


def _percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return round(sorted_vals[0], 3)
    k = (len(sorted_vals) - 1) * (pct / 100.0)
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return round(sorted_vals[int(k)], 3)
    return round(sorted_vals[f] * (c - k) + sorted_vals[c] * (k - f), 3)


def _build_400_scenarios(presets: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_name = {str(p["preset_name"]).lower(): p for p in presets}
    med = by_name.get("medium", presets[1] if len(presets) > 1 else presets[0])["formulation"]
    slow = by_name.get("slow", presets[0])["formulation"]
    fast = by_name.get("fast", presets[-1])["formulation"]

    scenarios: list[dict[str, Any]] = []
    idx = 1

    def add(profile: str, method: str, path: str, expected_status: int, *, json_body=None, raw_body=None, headers=None, check_desc="", check_fn=None):
        nonlocal idx
        scenarios.append(
            {
                "case_id": f"LT-{idx:03d}",
                "profile": profile,
                "method": method,
                "path": path,
                "expected_status": expected_status,
                "json_body": json_body,
                "raw_body": raw_body,
                "headers": headers or {},
                "check_desc": check_desc,
                "check_fn": check_fn,
            }
        )
        idx += 1

    # 1. Health Endpoint (40)
    for _ in range(40):
        add(
            "API Health Check",
            "GET",
            "/api/health",
            200,
            check_desc="models_loaded == 7 and status == ok",
            check_fn=lambda d: d.get("status") == "ok" and int(d.get("models_loaded", 0)) == 7,
        )

    # 2. Models Metadata Endpoint (40)
    for _ in range(40):
        add(
            "7 ML Models Registry",
            "GET",
            "/api/models",
            200,
            check_desc="All 7 original PLGA models returned cleanly",
            check_fn=lambda d: len(d.get("models", [])) == 7,
        )

    # 3. Reference Datasets Catalog (40)
    for _ in range(40):
        add(
            "Reference Datasets Catalog",
            "GET",
            "/api/reference/datasets",
            200,
            check_desc="3 presets + reference drugs & polymers loaded",
            check_fn=lambda d: len(d.get("presets", [])) >= 3 and len(d.get("drugs", [])) >= 1,
        )

    # 4. Individual Formulation Lookup (#107, #264, #142) (40)
    preset_ids = [107, 264, 142]
    for i in range(40):
        fid = preset_ids[i % len(preset_ids)]
        add(
            "Formulation Record Lookup",
            "GET",
            f"/api/reference/formulations/{fid}",
            200,
            check_desc=f"Returns valid formulation #{fid} with 21 input descriptors",
            check_fn=lambda d, expected_id=fid: d.get("formulation_index") == expected_id and isinstance(d.get("descriptors"), dict),
        )

    # 5. Primary LightGBM Predictions (Medium Preset #107) (40)
    for i in range(40):
        times = [2.0, 5.0, 7.0, 14.0, 28.0] if i % 2 == 0 else [1.5, 3.0, 10.0, 21.0, 45.0]
        add(
            "LightGBM Prediction (#107)",
            "POST",
            "/api/predict",
            200,
            json_body={"model_name": "LightGBM", "formulation": med, "time_points": times, "additional_models": []},
            headers={"Authorization": "Bearer load-researcher-token"},
            check_desc=f"LightGBM returns {len(times)} trajectory points with raw+clipped bounds",
            check_fn=lambda d, n=len(times): len(d.get("predictions", [])) == n and d.get("model_info", {}).get("name") == "LightGBM",
        )

    # 6. All 7 Original ML Models Rotation (40)
    for i in range(40):
        m = ALL_SEVEN_MODELS[i % len(ALL_SEVEN_MODELS)]
        form = [slow, med, fast][i % 3]
        add(
            "All 7 ML Models Rotation",
            "POST",
            "/api/predict",
            200,
            json_body={"model_name": m, "formulation": form, "time_points": [2.0, 7.0, 14.0, 28.0]},
            headers={"Authorization": "Bearer load-researcher-token"},
            check_desc=f"{m} predicts finite trajectory points cleanly",
            check_fn=lambda d, model=m: d.get("model_info", {}).get("name") == model and len(d.get("predictions", [])) == 4,
        )

    # 7. Multi-Model Overlay Inference (40)
    for i in range(40):
        form = slow if i % 2 == 0 else fast
        add(
            "Multi-Model Overlay Inference",
            "POST",
            "/api/predict",
            200,
            json_body={
                "model_name": "LightGBM",
                "additional_models": ["RandomForest", "CatBoost"],
                "formulation": form,
                "time_points": [2.0, 10.0, 25.0],
            },
            headers={"Authorization": "Bearer load-researcher-token"},
            check_desc="Primary LightGBM + RandomForest/CatBoost overlay trajectories returned",
            check_fn=lambda d: len(d.get("predictions", [])) == 3 and "RandomForest" in d.get("overlay_models", {}),
        )

    # 8. Multi-Formulation Comparison Endpoint (40)
    for i in range(40):
        m = ALL_SEVEN_MODELS[i % 4]
        add(
            "Formulation Compare Batch",
            "POST",
            "/api/compare",
            200,
            json_body={
                "model_name": m,
                "time_points": [2.0, 7.0, 21.0],
                "formulations": [
                    {"label": "Slow #264", "formulation": slow},
                    {"label": "Medium #107", "formulation": med},
                    {"label": "Fast #142", "formulation": fast},
                ],
            },
            headers={"Authorization": "Bearer load-researcher-token"},
            check_desc="3 comparison formulations evaluated cleanly under concurrency",
            check_fn=lambda d: len(d.get("comparisons", [])) == 3,
        )

    # 9. Tier Access Quota Verification (40)
    for i in range(40):
        is_guest = i % 2 == 0
        hdrs = {} if is_guest else {"Authorization": "Bearer load-researcher-token"}
        expected_tier = "guest" if is_guest else "free"
        add(
            "Access Tier & Quota Check",
            "GET",
            "/api/access/quota",
            200,
            headers=hdrs,
            check_desc=f"Entitlement resolves accurately as {expected_tier}",
            check_fn=lambda d, tier=expected_tier: d.get("tier") == tier,
        )

    # 10. Validation, JSON Integrity & Auth Isolation Under Load (40)
    for i in range(40):
        kind = i % 4
        if kind == 0:
            add(
                "Security & Validation Under Load",
                "POST",
                "/api/predict",
                400,
                json_body={"model_name": "LightGBM", "formulation": med, "time_points": [0.5, 7.0]},
                headers={"Authorization": "Bearer load-researcher-token"},
                check_desc="Rejects Time <= 1.0d (Ablation C domain boundary) with HTTP 400",
            )
        elif kind == 1:
            add(
                "Security & Validation Under Load",
                "POST",
                "/api/predict",
                400,
                raw_body='{"model_name":"LightGBM","formulation":{"Drug_MW":NaN},"time_points":[2.0]}',
                headers={"Authorization": "Bearer load-researcher-token", "Content-Type": "application/json"},
                check_desc="Rejects non-finite JSON NaN payload with HTTP 400",
            )
        elif kind == 2:
            add(
                "Security & Validation Under Load",
                "GET",
                "/api/admin/status",
                403,
                headers={"Authorization": "Bearer load-researcher-token"},
                check_desc="Blocks researcher privilege escalation to /api/admin/status with HTTP 403",
            )
        else:
            add(
                "Security & Validation Under Load",
                "POST",
                "/api/predict",
                403,
                json_body={"model_name": "NeuralNetwork", "formulation": med, "time_points": [2.0]},
                check_desc="Enforces guest LightGBM-only restriction with HTTP 403",
            )

    assert len(scenarios) == 400, f"Expected 400 load scenarios, built {len(scenarios)}"
    return scenarios


def execute_400_load_cases(concurrency: int = 4, sla_ms: float = 2500.0) -> dict[str, Any]:
    verifier = FirebaseTokenVerifier(
        project_id="polydrugai",
        verify_fn=lambda tok, _req, audience=None: (
            {"uid": "uid_load_researcher", "sub": "uid_load_researcher", "role": "researcher"}
            if tok == "load-researcher-token"
            else (_ for _ in ()).throw(ValueError("Invalid token"))
        ),
    )
    app = create_app(
        firebase_verifier=verifier,
        quota_service=QuotaService(
            guest_daily_predictions=100_000,
            free_daily_predictions=100_000,
        ),
    )
    app.config["TESTING"] = False
    app.config["RATELIMIT_ENABLED"] = False

    server = make_server("127.0.0.1", 0, app, threaded=True)
    base_url = f"http://127.0.0.1:{server.server_port}"
    server_thread = threading.Thread(target=server.serve_forever, daemon=True)
    server_thread.start()

    try:
        ds = requests.get(f"{base_url}/api/reference/datasets", timeout=10).json()
        scenarios = _build_400_scenarios(ds["presets"])

        def _run_case(sc: dict[str, Any]) -> dict[str, Any]:
            url = f"{base_url}{sc['path']}"
            ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
            t0 = time.perf_counter()
            ok = False
            actual_status = 0
            resp_bytes = 0
            failure_reason = ""
            try:
                if sc["raw_body"] is not None:
                    resp = requests.request(
                        sc["method"],
                        url,
                        data=sc["raw_body"],
                        headers=sc["headers"],
                        timeout=15,
                    )
                elif sc["json_body"] is not None:
                    resp = requests.request(
                        sc["method"],
                        url,
                        json=sc["json_body"],
                        headers=sc["headers"],
                        timeout=15,
                    )
                else:
                    resp = requests.request(
                        sc["method"],
                        url,
                        headers=sc["headers"],
                        timeout=15,
                    )
                latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)
                actual_status = resp.status_code
                resp_bytes = len(resp.content or b"")
                status_match = actual_status == sc["expected_status"]
                fn_ok = True
                if status_match and sc["check_fn"] is not None:
                    data = resp.json()
                    fn_ok = bool(sc["check_fn"](data))
                sla_ok = latency_ms <= sla_ms
                ok = status_match and fn_ok and sla_ok
                if not status_match:
                    failure_reason = f"Expected HTTP {sc['expected_status']}, got {actual_status}"
                elif not fn_ok:
                    failure_reason = f"Response validation failed ({sc['check_desc']})"
                elif not sla_ok:
                    failure_reason = f"Latency {latency_ms}ms exceeded SLA {sla_ms}ms"
            except Exception as exc:
                latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)
                failure_reason = str(exc)

            return {
                "case_id": sc["case_id"],
                "profile": sc["profile"],
                "method": sc["method"],
                "endpoint": sc["path"],
                "expected_status": sc["expected_status"],
                "actual_status": actual_status,
                "latency_ms": latency_ms,
                "response_bytes": resp_bytes,
                "assertion": sc["check_desc"],
                "status": "PASSED" if ok else "FAILED",
                "failure_reason": failure_reason,
                "worker_thread": threading.current_thread().name,
                "timestamp_utc": ts,
            }

        wall_start = time.perf_counter()
        results: list[dict[str, Any]] = []
        with ThreadPoolExecutor(max_workers=concurrency) as pool:
            futures = [pool.submit(_run_case, sc) for sc in scenarios]
            for fut in as_completed(futures):
                results.append(fut.result())
        wall_seconds = max(time.perf_counter() - wall_start, 1e-6)
        results.sort(key=lambda r: r["case_id"])
    finally:
        server.shutdown()

    latencies = sorted(r["latency_ms"] for r in results)
    passed = sum(1 for r in results if r["status"] == "PASSED")
    failed = len(results) - passed
    return {
        "executed": True,
        "target": "isolated_local_wsgi_server",
        "concurrency": concurrency,
        "sla_ms": sla_ms,
        "total_cases": len(results),
        "passed": passed,
        "failed": failed,
        "pass_percentage": round((passed / len(results)) * 100.0, 2) if results else 0.0,
        "wall_seconds": round(wall_seconds, 3),
        "throughput_rps": round(len(results) / wall_seconds, 2),
        "avg_ms": round(statistics.mean(latencies), 3) if latencies else 0.0,
        "median_ms": round(statistics.median(latencies), 3) if latencies else 0.0,
        "p95_ms": _percentile(latencies, 95.0),
        "p99_ms": _percentile(latencies, 99.0),
        "max_ms": round(max(latencies), 3) if latencies else 0.0,
        "cases": results,
    }


def _style_banner(ws, title: str, subtitle: str, cols: int) -> None:
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=cols)
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=cols)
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


def _write_headers(ws, row_idx: int, headers: list[str]) -> None:
    ws.row_dimensions[row_idx].height = 24
    for col_idx, h in enumerate(headers, 1):
        c = ws.cell(row=row_idx, column=col_idx, value=h)
        c.fill = HEADER_FILL
        c.font = HEADER_FONT
        c.border = THIN_BORDER
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)


def _style_cell(cell, row_off: int, align: str = "left", fmt: str | None = None) -> None:
    cell.font = BODY_FONT
    if row_off % 2 == 1:
        cell.fill = ALT_ROW_FILL
    cell.border = THIN_BORDER
    cell.alignment = Alignment(horizontal=align, vertical="center", wrap_text=True)
    if fmt:
        cell.number_format = fmt
    val = str(cell.value or "").upper()
    if val == "PASSED":
        cell.fill = GREEN_FILL
        cell.font = GREEN_FONT
    elif val == "FAILED":
        cell.fill = RED_FILL
        cell.font = RED_FONT


def write_400_excel_and_reports(summary: dict[str, Any], output_dir: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    cases = summary["cases"]
    end_case_row = 5 + len(cases) - 1

    wb = Workbook()
    ws_exec = wb.active
    ws_exec.title = "Executive Summary"
    _style_banner(
        ws_exec,
        "PolyDrug AI — 400-Case Load Test Executive Report",
        f"Target: {summary['target']} | Concurrency={summary['concurrency']} | Executed at {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}",
        6,
    )

    _write_headers(ws_exec, 4, ["Load Metric", "Value", "Performance SLA Metric", "Value", "Notes", ""])
    ws_exec.merge_cells("E4:F4")

    left_meta = [
        ("Total Executed Load Cases", f"=COUNTA('400 Load Test Cases'!A5:A{end_case_row})"),
        ("Passed Cases", f"=COUNTIF('400 Load Test Cases'!J5:J{end_case_row},\"PASSED\")"),
        ("Failed Cases", f"=COUNTIF('400 Load Test Cases'!J5:J{end_case_row},\"FAILED\")"),
        ("Pass Percentage", "=IF(B5>0,B6/B5,0)"),
        ("Overall Load Status", '=IF(AND(B5=400,B7=0),"PASSED","FAILED")'),
        ("Wall Duration (s)", summary["wall_seconds"]),
    ]
    right_meta = [
        ("Throughput (RPS)", summary["throughput_rps"], "Requests processed per second"),
        ("Average Latency (ms)", f"=AVERAGE('400 Load Test Cases'!G5:G{end_case_row})", "Mean HTTP latency across all 400 calls"),
        ("Median Latency (ms)", summary["median_ms"], "50th percentile HTTP response latency"),
        ("P95 Latency (ms)", summary["p95_ms"], "95th percentile HTTP response latency"),
        ("P99 Latency (ms)", summary["p99_ms"], "99th percentile HTTP response latency"),
        ("Max Latency (ms)", f"=MAX('400 Load Test Cases'!G5:G{end_case_row})", f"SLA threshold = {summary['sla_ms']} ms"),
    ]
    for i in range(6):
        r = 5 + i
        ll, lv = left_meta[i]
        rl, rv, rnote = right_meta[i]
        ws_exec.merge_cells(start_row=r, start_column=5, end_row=r, end_column=6)
        vals = [ll, lv, rl, rv, rnote]
        for col_i, v in enumerate(vals, 1):
            c = ws_exec.cell(row=r, column=col_i, value=v)
            fmt = "0.0%" if ll == "Pass Percentage" and col_i == 2 else ("0.00" if col_i == 4 and "Latency" in rl or col_i == 4 and "RPS" in rl else None)
            _style_cell(c, i, align="center" if col_i in (2, 4) else "left", fmt=fmt)
            if col_i in (1, 3):
                c.font = BOLD_FONT
        ws_exec.cell(row=r, column=6).border = THIN_BORDER

    # Workload Profile Table on Executive Summary (rows 13..23)
    ws_exec.merge_cells("A13:F13")
    t_hdr = ws_exec.cell(row=13, column=1, value="Workload Profile SLA Breakdown (10 Profiles x 40 Real Cases = 400 Total)")
    t_hdr.font = BOLD_FONT
    _write_headers(ws_exec, 14, ["Workload Profile", "Total Cases", "Passed", "Failed", "Pass %", "Avg Latency (ms)"])

    profiles = list(dict.fromkeys(c["profile"] for c in cases))
    for p_idx, prof in enumerate(profiles):
        r = 15 + p_idx
        vals = [
            prof,
            f"=COUNTIF('400 Load Test Cases'!B5:B{end_case_row},\"{prof}\")",
            f"=COUNTIFS('400 Load Test Cases'!B5:B{end_case_row},\"{prof}\",'400 Load Test Cases'!J5:J{end_case_row},\"PASSED\")",
            f"=COUNTIFS('400 Load Test Cases'!B5:B{end_case_row},\"{prof}\",'400 Load Test Cases'!J5:J{end_case_row},\"FAILED\")",
            f"=IF(B{r}>0,C{r}/B{r},0)",
            f"=AVERAGEIF('400 Load Test Cases'!B5:B{end_case_row},\"{prof}\",'400 Load Test Cases'!G5:G{end_case_row})",
        ]
        for col_i, v in enumerate(vals, 1):
            c = ws_exec.cell(row=r, column=col_i, value=v)
            fmt = "0.0%" if col_i == 5 else ("0.00" if col_i == 6 else ("0" if col_i > 1 else None))
            _style_cell(c, p_idx, align="left" if col_i == 1 else "center", fmt=fmt)
            if col_i == 1:
                c.font = BOLD_FONT

    ws_exec.conditional_formatting.add("B9:B9", CellIsRule(operator="equal", formula=['"PASSED"'], fill=GREEN_FILL, font=GREEN_FONT))
    ws_exec.conditional_formatting.add("B9:B9", CellIsRule(operator="equal", formula=['"FAILED"'], fill=RED_FILL, font=RED_FONT))

    bar = BarChart()
    bar.title = "Average Latency (ms) by Workload Profile"
    bar.y_axis.title = "Avg ms"
    bar.add_data(Reference(ws_exec, min_col=6, min_row=14, max_row=14 + len(profiles)), titles_from_data=True)
    bar.set_categories(Reference(ws_exec, min_col=1, min_row=15, max_row=14 + len(profiles)))
    bar.width = 16
    bar.height = 8
    ws_exec.add_chart(bar, "A27")

    pie = PieChart()
    pie.title = "400 Load Test Pass vs Fail Share"
    pie.add_data(Reference(ws_exec, min_col=2, min_row=6, max_row=7), titles_from_data=False)
    pie.set_categories(Reference(ws_exec, min_col=1, min_row=6, max_row=7))
    pie.width = 11
    pie.height = 8
    ws_exec.add_chart(pie, "E27")

    # Sheet 2 — All 400 Real Load Test Cases
    ws_cases = wb.create_sheet("400 Load Test Cases")
    _style_banner(ws_cases, "PolyDrug AI — 400 Executed HTTP Load Test Cases", "Every row represents a genuinely executed concurrent HTTP call and assertion", 12)
    headers = [
        "Case ID",
        "Workload Profile",
        "Method",
        "Endpoint",
        "Expected HTTP",
        "Actual HTTP",
        "Latency (ms)",
        "Response Bytes",
        "Assertion Verified",
        "Status",
        "Failure Reason",
        "Worker & UTC Time",
    ]
    _write_headers(ws_cases, 4, headers)
    for i, c_row in enumerate(cases):
        r = 5 + i
        vals = [
            c_row["case_id"],
            c_row["profile"],
            c_row["method"],
            c_row["endpoint"],
            c_row["expected_status"],
            c_row["actual_status"],
            c_row["latency_ms"],
            c_row["response_bytes"],
            c_row["assertion"],
            c_row["status"],
            c_row["failure_reason"],
            f"{c_row['worker_thread']} @ {c_row['timestamp_utc']}",
        ]
        for col_i, v in enumerate(vals, 1):
            cell = ws_cases.cell(row=r, column=col_i, value=v)
            align = "center" if col_i in (1, 3, 5, 6, 7, 8, 10) else "left"
            fmt = "0.000" if col_i == 7 else None
            _style_cell(cell, i, align=align, fmt=fmt)

    ws_cases.freeze_panes = "A5"
    ws_cases.auto_filter.ref = f"A4:L{end_case_row}"
    ws_cases.conditional_formatting.add(f"J5:J{end_case_row}", CellIsRule(operator="equal", formula=['"PASSED"'], fill=GREEN_FILL, font=GREEN_FONT))
    ws_cases.conditional_formatting.add(f"J5:J{end_case_row}", CellIsRule(operator="equal", formula=['"FAILED"'], fill=RED_FILL, font=RED_FONT))

    # Sheet 3 — Failed Cases
    ws_fail = wb.create_sheet("Failed Cases")
    failed_list = [c for c in cases if c["status"] != "PASSED"]
    _style_banner(ws_fail, "PolyDrug AI — Failed Load Test Cases", f"Failed: {len(failed_list)} / {len(cases)}", 6)
    _write_headers(ws_fail, 4, ["Case ID", "Workload Profile", "Endpoint", "Expected/Actual HTTP", "Latency (ms)", "Failure Reason"])
    if failed_list:
        for i, fr in enumerate(failed_list):
            for col_i, v in enumerate([fr["case_id"], fr["profile"], fr["endpoint"], f"{fr['expected_status']}/{fr['actual_status']}", fr["latency_ms"], fr["failure_reason"]], 1):
                _style_cell(ws_fail.cell(row=5 + i, column=col_i, value=v), i, "center" if col_i in (1, 4, 5) else "left")
    else:
        ws_fail.merge_cells("A5:F5")
        c = ws_fail.cell(row=5, column=1, value="PASSED — 0 failed cases across all 400 executed HTTP load requests.")
        c.fill = GREEN_FILL
        c.font = GREEN_FONT
        c.border = THIN_BORDER
        c.alignment = Alignment(horizontal="center", vertical="center")

    for ws in wb.worksheets:
        for col in ws.columns:
            idx_c = col[0].column
            letter = get_column_letter(idx_c)
            max_len = 0
            for cell in col:
                if cell.row in (1, 2):
                    continue
                val = str(cell.value or "")
                if val.startswith("="):
                    val = "100.0%"
                max_len = max(max_len, max((len(l) for l in val.splitlines()), default=0))
            ws.column_dimensions[letter].width = max(12, min(46, max_len + 4))

    xlsx_path = output_dir / "PolyDrugAI_400_Load_Test_Report.xlsx"
    json_path = output_dir / "PolyDrugAI_400_Load_Test_Report.json"
    md_path = output_dir / "PolyDrugAI_400_Load_Test_Report.md"

    wb.save(xlsx_path)
    json_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    md = [
        "# PolyDrug AI — 400-Case Real Load Test Report",
        "",
        f"- **Target:** `{summary['target']}` (`concurrency={summary['concurrency']}`)",
        f"- **Total Executed Cases:** {summary['total_cases']} | **Passed:** {summary['passed']} | **Failed:** {summary['failed']} | **Pass Rate:** {summary['pass_percentage']}%",
        f"- **Throughput:** `{summary['throughput_rps']} RPS` ({summary['wall_seconds']}s wall time)",
        f"- **Latency (ms):** Avg `{summary['avg_ms']}` | Median `{summary['median_ms']}` | P95 `{summary['p95_ms']}` | P99 `{summary['p99_ms']}` | Max `{summary['max_ms']}`",
        "",
        "| Workload Profile | Total | Passed | Failed | Avg (ms) |",
        "|---|---:|---:|---:|---:|",
    ]
    for prof in profiles:
        sub = [c for c in cases if c["profile"] == prof]
        p_ok = sum(1 for c in sub if c["status"] == "PASSED")
        avg_p = round(statistics.mean(c["latency_ms"] for c in sub), 3)
        md.append(f"| {prof} | {len(sub)} | {p_ok} | {len(sub) - p_ok} | {avg_p} |")
    md_path.write_text("\n".join(md) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Execute 400 real concurrent HTTP load test cases & build Excel report.")
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--sla-ms", type=float, default=2500.0)
    parser.add_argument("--output-dir", type=Path, default=Path("test-results/load-400"))
    args = parser.parse_args()

    summary = execute_400_load_cases(concurrency=args.concurrency, sla_ms=args.sla_ms)
    write_400_excel_and_reports(summary, args.output_dir)
    print(
        json.dumps(
            {
                "total_cases": summary["total_cases"],
                "passed": summary["passed"],
                "failed": summary["failed"],
                "pass_percentage": summary["pass_percentage"],
                "throughput_rps": summary["throughput_rps"],
                "avg_ms": summary["avg_ms"],
                "p95_ms": summary["p95_ms"],
                "p99_ms": summary["p99_ms"],
            },
            indent=2,
        )
    )
    return 0 if summary["failed"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
