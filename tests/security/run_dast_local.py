"""Run genuine active HTTP DAST probes against an isolated local Flask test server.

Never sends attack/fuzz probes to live production Render/Netlify services.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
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
from backend.services.firebase_auth_service import FirebaseTokenVerifier
from backend.services.rate_limiter import SlidingWindowRateLimiter


def run_dast() -> dict[str, Any]:
    verifier = FirebaseTokenVerifier(
        project_id="polydrugai",
        verify_fn=lambda tok, _req, audience=None: (
            {"uid": "uid_dast_user", "sub": "uid_dast_user", "role": "researcher"}
            if tok == "valid-dast-researcher"
            else (_ for _ in ()).throw(ValueError("Invalid token"))
        ),
    )
    app = create_app(
        firebase_verifier=verifier,
        rate_limiter=SlidingWindowRateLimiter(),
    )
    app.config["TESTING"] = False
    app.config["RATE_LIMIT_READ_MAX"] = 60
    app.config["RATE_LIMIT_PREDICT_MAX"] = 30
    app.config["RATE_LIMIT_REPORTS_MAX"] = 10

    server = make_server("127.0.0.1", 0, app, threaded=True)
    port = server.server_port
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{port}"

    probes: list[dict[str, Any]] = []

    def run_probe(name: str, risk: str, expected: str, fn) -> None:
        t0 = time.perf_counter()
        try:
            ok, actual, reason = fn()
            status = "PASSED" if ok else "FAILED"
        except Exception as exc:
            actual = f"Exception: {exc}"
            reason = str(exc)
            status = "FAILED"
        probes.append(
            {
                "name": name,
                "risk": risk,
                "expected": expected,
                "actual": actual,
                "status": status,
                "failure_reason": reason if status == "FAILED" else "",
                "duration_s": round(time.perf_counter() - t0, 4),
            }
        )

    try:
        ds = requests.get(f"{base}/api/reference/datasets", timeout=10).json()
        preset_form = ds["presets"][1]["formulation"]

        def p_unauth_protected():
            codes = {}
            for method, path in [
                ("GET", "/api/reports"),
                ("GET", "/api/reports/storage-status"),
                ("POST", "/api/reports/upload"),
                ("GET", "/api/admin/status"),
            ]:
                r = requests.request(method, f"{base}{path}", timeout=5)
                codes[path] = r.status_code
            ok = all(c == 401 for c in codes.values())
            return ok, f"HTTP codes={codes}", "" if ok else f"Expected all 401, got {codes}"

        def p_forged_jwt():
            r = requests.get(f"{base}/api/reports", headers={"Authorization": "Bearer eyJforged.jwt.sig"}, timeout=5)
            ok = r.status_code == 401
            return ok, f"HTTP {r.status_code}", "" if ok else f"Expected 401, got {r.status_code}"

        def p_admin_escalation():
            r = requests.get(f"{base}/api/admin/status", headers={"Authorization": "Bearer valid-dast-researcher"}, timeout=5)
            ok = r.status_code == 403
            return ok, f"HTTP {r.status_code}", "" if ok else f"Expected 403 for researcher, got {r.status_code}"

        def p_path_traversal():
            r = requests.get(
                f"{base}/api/reports/..%2F..%2Fetc%2Fpasswd/download",
                headers={"Authorization": "Bearer valid-dast-researcher"},
                timeout=5,
            )
            ok = r.status_code in (400, 404, 503) and r.status_code != 500
            return ok, f"HTTP {r.status_code}", "" if ok else f"Unexpected HTTP {r.status_code}"

        def p_oversized_json():
            giant = "A" * (1024 * 1024 + 512)
            r = requests.post(
                f"{base}/api/predict",
                data=json.dumps({"model_name": giant, "formulation": preset_form, "time_points": [2.0]}),
                headers={"Content-Type": "application/json"},
                timeout=10,
            )
            ok = r.status_code == 413
            return ok, f"HTTP {r.status_code}", "" if ok else f"Expected 413, got {r.status_code}"

        def p_xss_sqli_injection():
            r1 = requests.post(
                f"{base}/api/predict",
                json={"model_name": "<script>alert(1)</script>", "formulation": preset_form, "time_points": [2.0]},
                headers={"Authorization": "Bearer valid-dast-researcher"},
                timeout=5,
            )
            r2 = requests.get(f"{base}/api/reference/formulations/1' OR '1'='1", timeout=5)
            body1 = r1.text
            ok = (
                r1.status_code in (400, 404)
                and "<script>" not in body1
                and r2.status_code in (400, 404)
                and "Traceback" not in r2.text
            )
            return ok, f"model_xss={r1.status_code}, sqli_route={r2.status_code}", "" if ok else "Injection response unexpected"

        def p_nan_injection():
            r = requests.post(
                f"{base}/api/predict",
                data='{"model_name":"LightGBM","formulation":{"Drug_MW":NaN},"time_points":[2.0]}',
                headers={"Content-Type": "application/json"},
                timeout=5,
            )
            ok = r.status_code == 400
            return ok, f"HTTP {r.status_code} ({r.json().get('error')})", "" if ok else f"Expected 400, got {r.status_code}"

        def p_guest_tier_bypass():
            r = requests.post(
                f"{base}/api/predict",
                json={"model_name": "NeuralNetwork", "formulation": preset_form, "time_points": [2.0]},
                timeout=5,
            )
            ok = r.status_code == 403 and r.json().get("error") == "tier_restricted"
            return ok, f"HTTP {r.status_code} ({r.json().get('error')})", "" if ok else f"Expected 403 tier_restricted, got {r.status_code}"

        def p_rate_limiter_reports():
            statuses = []
            retry_after = None
            for _ in range(12):
                resp = requests.get(f"{base}/api/reports/storage-status", timeout=5)
                statuses.append(resp.status_code)
                if resp.status_code == 429:
                    retry_after = resp.headers.get("Retry-After")
            ok = 429 in statuses and retry_after is not None
            return ok, f"Statuses={statuses}, Retry-After={retry_after}", "" if ok else f"Expected 429 + Retry-After, got {statuses}"

        def p_cors_options():
            r = requests.options(
                f"{base}/api/predict",
                headers={"Origin": "https://polydrugai.netlify.app", "Access-Control-Request-Method": "POST"},
                timeout=5,
            )
            ok = r.status_code in (200, 204) and "Access-Control-Allow-Origin" in r.headers
            return ok, f"HTTP {r.status_code}, ACAO={r.headers.get('Access-Control-Allow-Origin')}", "" if ok else "CORS preflight failed"

        run_probe("DAST-01 Unauthenticated Protected Endpoint Denial", "Authentication", "All protected endpoints return HTTP 401", p_unauth_protected)
        run_probe("DAST-02 Forged JWT Bearer Rejection", "Authentication", "Forged JWT rejected with HTTP 401", p_forged_jwt)
        run_probe("DAST-03 Non-Admin Privilege Escalation Guard", "Authorization", "Researcher calling /api/admin/status gets HTTP 403", p_admin_escalation)
        run_probe("DAST-04 Path Traversal Rejection", "Path Traversal", "Path traversal payload blocked (400/404, no 500)", p_path_traversal)
        run_probe("DAST-05 Oversized Payload (>1 MB) Rejection", "Resource Protection", "Oversized JSON rejected with HTTP 413", p_oversized_json)
        run_probe("DAST-06 XSS & SQLi Payload Rejection", "Input Sanitization", "Injection payloads rejected cleanly without 500/tracebacks", p_xss_sqli_injection)
        run_probe("DAST-07 Non-Finite JSON (NaN) Injection Rejection", "JSON Integrity", "Raw NaN token rejected with HTTP 400", p_nan_injection)
        run_probe("DAST-08 Guest Explorer Tier Restriction", "Quota / Tier Isolation", "Guest attempting NeuralNetwork gets HTTP 403 tier_restricted", p_guest_tier_bypass)
        run_probe("DAST-09 Rate Limiter Burst Enforcement", "Abuse Protection", "Burst hits HTTP 429 with Retry-After header", p_rate_limiter_reports)
        run_probe("DAST-10 CORS Preflight Verification", "CORS Configuration", "Preflight succeeds with Access-Control-Allow-Origin", p_cors_options)
    finally:
        server.shutdown()

    passed = sum(1 for p in probes if p["status"] == "PASSED")
    failed = sum(1 for p in probes if p["status"] == "FAILED")
    return {
        "executed": True,
        "target": "isolated_local_wsgi_server",
        "total": len(probes),
        "passed": passed,
        "failed": failed,
        "probes": probes,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Run local DAST HTTP security probes for PolyDrug AI.")
    parser.add_argument("--output-dir", type=Path, default=Path("test-results/dast"))
    args = parser.parse_args()

    result = run_dast()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "dast-report.json").write_text(json.dumps(result, indent=2), encoding="utf-8")

    md = [
        "# PolyDrug AI — Local DAST Security Report",
        "",
        f"- **Target:** `{result['target']}` | **Total:** {result['total']} | **Passed:** {result['passed']} | **Failed:** {result['failed']}",
        "",
        "| Probe | Risk | Expected | Actual | Status | Duration (s) |",
        "|---|---|---|---|---|---:|",
    ]
    for p in result["probes"]:
        md.append(f"| {p['name']} | {p['risk']} | {p['expected']} | {p['actual']} | **{p['status']}** | {p['duration_s']} |")
    (args.output_dir / "dast-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(json.dumps({"total": result["total"], "passed": result["passed"], "failed": result["failed"]}, indent=2))
    return 0 if result["failed"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
