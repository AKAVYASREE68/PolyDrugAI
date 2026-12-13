"""End-to-end Playwright browser tests against built React frontend + local Flask backend.

Runs against `web/dist` served locally on an ephemeral port and an isolated local Flask API.
Never touches live production hosting or external credentials.
"""

from __future__ import annotations

import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import sys
import threading
import time
from typing import Any

from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
WEB_DIST = PROJECT_ROOT / "web" / "dist"
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app


class _SpaHandler(SimpleHTTPRequestHandler):
    """Serve Vite dist bundle with SPA fallback to index.html for client-side routes."""

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return

    def translate_path(self, path: str) -> str:
        clean = path.split("?", 1)[0].split("#", 1)[0]
        candidate = WEB_DIST / clean.lstrip("/")
        if clean == "/" or not candidate.exists() or candidate.is_dir():
            return str(WEB_DIST / "index.html")
        return str(candidate)


def _launch_browser(p):
    chrome_win = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")
    edge_win = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
    if os.name == "nt":
        if chrome_win.exists():
            return p.chromium.launch(executable_path=str(chrome_win), headless=True)
        if edge_win.exists():
            return p.chromium.launch(executable_path=str(edge_win), headless=True)
    return p.chromium.launch(headless=True)


def run_e2e_suite() -> dict[str, Any]:
    if not (WEB_DIST / "index.html").exists():
        raise FileNotFoundError(f"Missing built React dist at {WEB_DIST}. Run npm run build first.")

    app = create_app()
    app.config["TESTING"] = True
    api_server = make_server("127.0.0.1", 0, app, threaded=True)
    api_port = api_server.server_port
    api_thread = threading.Thread(target=api_server.serve_forever, daemon=True)
    api_thread.start()

    handler = functools.partial(_SpaHandler, directory=str(WEB_DIST))
    web_server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    web_port = web_server.server_port
    web_thread = threading.Thread(target=web_server.serve_forever, daemon=True)
    web_thread.start()

    web_base = f"http://127.0.0.1:{web_port}"
    api_base = f"http://127.0.0.1:{api_port}"
    cases: list[dict[str, Any]] = []

    def record(name: str, fn) -> None:
        t0 = time.perf_counter()
        try:
            detail = fn()
            cases.append(
                {
                    "name": name,
                    "status": "passed",
                    "duration_s": round(time.perf_counter() - t0, 3),
                    "detail": detail or "ok",
                }
            )
        except Exception as exc:
            cases.append(
                {
                    "name": name,
                    "status": "failed",
                    "duration_s": round(time.perf_counter() - t0, 3),
                    "detail": str(exc),
                }
            )

    try:
        with sync_playwright() as p:
            browser = _launch_browser(p)
            context = browser.new_context(viewport={"width": 1440, "height": 900})

            # Intercept calls targeting production Render or localhost:5000 and route to ephemeral local Flask test server
            def _route_api(route):
                url = route.request.url
                for prefix in ("https://polydrug-ai-backend.onrender.com", "http://127.0.0.1:5000", "http://localhost:5000"):
                    if url.startswith(prefix):
                        target = api_base + url[len(prefix):]
                        method = route.request.method
                        headers = dict(route.request.headers)
                        headers.pop("host", None)
                        body = route.request.post_data_buffer
                        api_res = context.request.fetch(target, method=method, headers=headers, data=body)
                        route.fulfill(
                            status=api_res.status,
                            headers=api_res.headers,
                            body=api_res.body(),
                        )
                        return
                route.continue_()

            context.route("**/api/**", _route_api)
            page = context.new_page()
            console_errors: list[str] = []
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)

            def check_landing():
                page.goto(f"{web_base}/", wait_until="networkidle")
                page.wait_for_selector("text=PLGA", timeout=10000)
                return f"Title: {page.title()}"

            def check_auth_screens():
                page.goto(f"{web_base}/login", wait_until="networkidle")
                page.wait_for_selector("button:has-text('Continue with Google')", timeout=10000)
                page.goto(f"{web_base}/register", wait_until="networkidle")
                page.wait_for_selector("text=Create Free Researcher Account", timeout=10000)
                return "Login and Register routes rendered Google and Email/Password forms"

            def check_protected_redirects():
                for protected_route in ("/history", "/reports", "/compare"):
                    page.goto(f"{web_base}{protected_route}", wait_until="networkidle")
                    page.wait_for_url("**/login", timeout=10000)
                return "Unauthenticated /history, /reports, /compare all redirected cleanly to /login"

            def check_guest_prediction_flow():
                page.goto(f"{web_base}/login", wait_until="networkidle")
                page.click("button:has-text('Explore as Guest')")
                page.wait_for_url("**/predict", timeout=10000)
                page.wait_for_selector("button:has-text('Load Medium Preset')", timeout=10000)
                page.click("button:has-text('Load Medium Preset')")
                for _ in range(4):
                    page.click("button:has-text('Next Step')")
                page.wait_for_selector("text=Step 5: Review Formulation & Select ML Models", timeout=10000)
                page.click("button:has-text('Run Prediction')")
                try:
                    page.wait_for_url("**/results/**", timeout=15000)
                except Exception as exc:
                    err_banner = page.locator("form").locator("xpath=preceding-sibling::div[1]").all_inner_texts()
                    body_txt = page.locator("body").inner_text()[:600]
                    raise RuntimeError(f"{exc} | url={page.url} | err={err_banner} | body={body_txt}") from exc
                page.wait_for_selector("text=LightGBM", timeout=10000)
                return f"Navigated to results page: {page.url}"

            def check_dashboard_and_responsive():
                page.set_viewport_size({"width": 390, "height": 844})
                page.goto(f"{web_base}/dashboard", wait_until="networkidle")
                page.wait_for_selector("text=PLGA", timeout=10000)
                page.set_viewport_size({"width": 1440, "height": 900})
                return "Guest Dashboard rendered on desktop & mobile (390x844)"

            record("E2E Landing Page Render", check_landing)
            record("E2E Login & Register Screens", check_auth_screens)
            record("E2E Protected Route Guards (/history, /reports, /compare -> /login)", check_protected_redirects)
            record("E2E Guest Explorer Prediction Wizard (#107 -> Results)", check_guest_prediction_flow)
            record("E2E Guest Dashboard & Responsive Viewport", check_dashboard_and_responsive)

            browser.close()
    finally:
        web_server.shutdown()
        api_server.shutdown()

    passed = sum(1 for c in cases if c["status"] == "passed")
    failed = sum(1 for c in cases if c["status"] == "failed")
    return {
        "executed": True,
        "engine": "Playwright Chromium (Selenium WebDriver Grid not configured)",
        "total": len(cases),
        "passed": passed,
        "failed": failed,
        "cases": cases,
        "console_error_count": len(console_errors) if "console_errors" in locals() else 0,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Run headless Playwright E2E tests for PolyDrug AI.")
    parser.add_argument("--output", type=str, default="test-results/e2e-results.json")
    args = parser.parse_args()

    result = run_e2e_suite()
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(result, indent=2), encoding="utf-8")
    md = [
        "# PolyDrug AI — Browser Automation E2E Report",
        "",
        f"- **Execution Engine:** {result['engine']}",
        f"- **Selenium WebDriver:** NOT EXECUTED (Playwright Chromium executed instead without impersonating Selenium)",
        f"- **Total Playwright Cases:** {result['total']} | **Passed:** {result['passed']} | **Failed:** {result['failed']} | **Console Errors:** {result['console_error_count']}",
        "",
        "| Case | Status | Duration (s) | Details |",
        "|---|---|---:|---|",
    ]
    for c in result["cases"]:
        md.append(f"| {c['name']} | **{c['status'].upper()}** | {c['duration_s']} | {c['detail']} |")
    (out_path.parent / "selenium-e2e-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0 if result["failed"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
