"""Controlled local-only load and concurrency benchmark for PolyDrug AI Flask API.

Never targets production services unless explicitly passed a non-production staging URL.
Generates real request latency percentiles (average, median, P95, P99), throughput, and error rates.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import math
from pathlib import Path
import statistics
import sys
import threading
import time
from typing import Any

import requests
from werkzeug.serving import make_server

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app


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
    d0 = sorted_vals[f] * (c - k)
    d1 = sorted_vals[c] * (k - f)
    return round(d0 + d1, 3)


def run_benchmark(
    total_requests: int = 40,
    concurrency: int = 4,
    base_url: str | None = None,
) -> dict[str, Any]:
    server = None
    thread = None

    if base_url:
        if "onrender.com" in base_url.lower() or "netlify.app" in base_url.lower():
            raise ValueError("Refusing to run automated load test against live production hosting.")
        target_url = base_url.rstrip("/")
    else:
        app = create_app()
        # Disable process rate-limiter and quota limits only for isolated local throughput benchmarking
        app.config["RATELIMIT_ENABLED"] = False
        app.config["QUOTA_ENFORCEMENT_ENABLED"] = False
        server = make_server("127.0.0.1", 0, app, threaded=True)
        port = server.server_port
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        target_url = f"http://127.0.0.1:{port}"

    try:
        ds_resp = requests.get(f"{target_url}/api/reference/datasets", timeout=10)
        ds_resp.raise_for_status()
        presets = ds_resp.json()["presets"]
        med_formulation = presets[1]["formulation"]

        tasks: list[tuple[str, str, dict[str, Any] | None]] = []
        for idx in range(total_requests):
            mod = idx % 4
            if mod == 0:
                tasks.append(("GET", "/api/health", None))
            elif mod == 1:
                tasks.append(("GET", "/api/models", None))
            elif mod == 2:
                tasks.append(("GET", "/api/reference/datasets", None))
            else:
                tasks.append(
                    (
                        "POST",
                        "/api/predict",
                        {
                            "model_name": "LightGBM",
                            "additional_models": [],
                            "formulation": med_formulation,
                            "time_points": [2.0, 5.0, 7.0, 14.0, 28.0],
                        },
                    )
                )

        latencies_ms: list[float] = []
        success_count = 0
        failure_count = 0
        endpoint_stats: dict[str, list[float]] = {}
        endpoint_ok: dict[str, int] = {}
        endpoint_fail: dict[str, int] = {}

        def _exec_one(spec: tuple[str, str, dict[str, Any] | None]) -> tuple[str, bool, float]:
            method, path, payload = spec
            t0 = time.perf_counter()
            try:
                if method == "GET":
                    resp = requests.get(f"{target_url}{path}", timeout=15)
                else:
                    resp = requests.post(f"{target_url}{path}", json=payload, timeout=15)
                ok = 200 <= resp.status_code < 300
            except Exception:
                ok = False
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            return f"{method} {path}", ok, elapsed_ms

        wall_start = time.perf_counter()
        with ThreadPoolExecutor(max_workers=concurrency) as pool:
            futures = [pool.submit(_exec_one, spec) for spec in tasks]
            for fut in as_completed(futures):
                label, ok, elapsed_ms = fut.result()
                latencies_ms.append(elapsed_ms)
                endpoint_stats.setdefault(label, []).append(elapsed_ms)
                if ok:
                    success_count += 1
                    endpoint_ok[label] = endpoint_ok.get(label, 0) + 1
                else:
                    failure_count += 1
                    endpoint_fail[label] = endpoint_fail.get(label, 0) + 1
        wall_seconds = max(time.perf_counter() - wall_start, 1e-6)

        sorted_lat = sorted(latencies_ms)
        avg_ms = round(statistics.mean(sorted_lat), 3) if sorted_lat else 0.0
        median_ms = round(statistics.median(sorted_lat), 3) if sorted_lat else 0.0
        p95_ms = _percentile(sorted_lat, 95.0)
        p99_ms = _percentile(sorted_lat, 99.0)
        throughput_rps = round(total_requests / wall_seconds, 2)
        error_rate_pct = round((failure_count / total_requests) * 100.0, 2) if total_requests else 0.0

        per_endpoint = {}
        for ep, vals in sorted(endpoint_stats.items()):
            s_vals = sorted(vals)
            ok_cnt = endpoint_ok.get(ep, 0)
            fail_cnt = endpoint_fail.get(ep, 0)
            ep_total = len(vals)
            per_endpoint[ep] = {
                "count": ep_total,
                "success_count": ok_cnt,
                "failure_count": fail_cnt,
                "avg_ms": round(statistics.mean(s_vals), 3),
                "median_ms": round(statistics.median(s_vals), 3),
                "p95_ms": _percentile(s_vals, 95.0),
                "p99_ms": _percentile(s_vals, 99.0),
                "error_rate_percent": round((fail_cnt / ep_total) * 100.0, 2) if ep_total else 0.0,
            }

        return {
            "executed": True,
            "target": "in_process_local_wsgi_server" if base_url is None else target_url,
            "concurrency": concurrency,
            "request_count": total_requests,
            "success_count": success_count,
            "failure_count": failure_count,
            "wall_seconds": round(wall_seconds, 3),
            "avg_response_ms": avg_ms,
            "median_response_ms": median_ms,
            "p95_response_ms": p95_ms,
            "p99_response_ms": p99_ms,
            "throughput_rps": throughput_rps,
            "error_rate_percent": error_rate_pct,
            "endpoints": per_endpoint,
        }
    finally:
        if server is not None:
            server.shutdown()


def main() -> int:
    parser = argparse.ArgumentParser(description="Run controlled local load test for PolyDrug AI API.")
    parser.add_argument("--requests", type=int, default=40)
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--base-url", type=str, default=None)
    parser.add_argument("--output", type=str, default="test-results/load-test-results.json")
    args = parser.parse_args()

    result = run_benchmark(
        total_requests=args.requests,
        concurrency=args.concurrency,
        base_url=args.base_url,
    )
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(result, indent=2), encoding="utf-8")

    md = [
        "# PolyDrug AI — Controlled Local Load & Performance Report",
        "",
        f"- **Target:** `{result['target']}` (`concurrency={result['concurrency']}`)",
        f"- **Total Requests:** {result['request_count']} | **Success:** {result['success_count']} | **Failed:** {result['failure_count']} | **Error Rate:** {result['error_rate_percent']}%",
        f"- **Latency (ms):** Avg `{result['avg_response_ms']}`, Median `{result['median_response_ms']}`, P95 `{result['p95_response_ms']}`, P99 `{result['p99_response_ms']}`",
        f"- **Throughput:** `{result['throughput_rps']} RPS` ({result['wall_seconds']}s wall time)",
        "",
        "| Endpoint | Count | Success | Failed | Avg (ms) | Median (ms) | P95 (ms) | P99 (ms) | Error (%) |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for ep, st in sorted((result.get("endpoints") or {}).items()):
        md.append(
            f"| `{ep}` | {st['count']} | {st['success_count']} | {st['failure_count']} | {st['avg_ms']} | {st['median_ms']} | {st['p95_ms']} | {st['p99_ms']} | {st['error_rate_percent']} |"
        )
    (out_path.parent / "load-test-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0 if result["failure_count"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
