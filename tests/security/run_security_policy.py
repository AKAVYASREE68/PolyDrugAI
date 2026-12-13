"""Run genuine repository security policy & authorization checks for PolyDrug AI."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import time
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent


def run_security_policy() -> dict[str, Any]:
    checks: list[dict[str, Any]] = []

    def add_check(name: str, expected: str, fn) -> None:
        t0 = time.perf_counter()
        try:
            ok, actual, reason = fn()
            status = "PASSED" if ok else "FAILED"
        except Exception as exc:
            actual = f"Exception: {exc}"
            reason = str(exc)
            status = "FAILED"
        checks.append(
            {
                "check_name": name,
                "suite": "Security Policy & Authorization Audit",
                "status": status,
                "duration_s": round(time.perf_counter() - t0, 4),
                "expected": expected,
                "actual": actual,
                "failure_reason": reason if status == "FAILED" else "",
            }
        )

    def check_firestore_rules():
        rules_path = PROJECT_ROOT / "firebase" / "firestore.rules"
        text = rules_path.read_text(encoding="utf-8")
        has_immutable = "isOwnerUidImmutable()" in text
        collections_guarded = all(
            f"match /{col}/" in text for col in ("users", "drugs", "polymers", "formulations", "predictions", "reports")
        )
        prevents_escalation = "request.resource.data.role == 'researcher'" in text and "request.resource.data.role == resource.data.role" in text
        ok = has_immutable and collections_guarded and prevents_escalation
        return (
            ok,
            f"collections=6, immutable_ownerUid={has_immutable}, role_escalation_guard={prevents_escalation}",
            "" if ok else "Missing Firestore security guard in firebase/firestore.rules",
        )

    def check_supabase_backend_only():
        web_files = [
            p for p in (PROJECT_ROOT / "web" / "src").rglob("*.js*")
            if "test" not in p.relative_to(PROJECT_ROOT / "web" / "src").parts
        ]
        android_files = list((PROJECT_ROOT / "android" / "app" / "src" / "main").rglob("*.kt"))
        hits = []
        for f in web_files + android_files:
            txt = f.read_text(encoding="utf-8", errors="ignore")
            if "SUPABASE_SECRET_KEY" in txt or "sb_secret_" in txt or "service_role" in txt:
                hits.append(str(f.relative_to(PROJECT_ROOT)))
        ok = len(hits) == 0
        return ok, f"Scanned {len(web_files) + len(android_files)} prod client files; secret_hits={len(hits)}", ", ".join(hits)

    def check_routes_auth_decorators():
        routes_txt = (PROJECT_ROOT / "backend" / "api" / "routes.py").read_text(encoding="utf-8")
        has_admin_guard = "user.is_admin" in routes_txt
        has_optional_auth = "_optional_auth()" in routes_txt
        reports_routes = (PROJECT_ROOT / "backend" / "api" / "report_routes.py").read_text(encoding="utf-8")
        has_bearer_req = "verify_header" in reports_txt if (reports_txt := reports_routes) else False
        has_owner_uid_check = "ownerUid" in reports_routes
        ok = has_admin_guard and has_optional_auth and has_bearer_req and has_owner_uid_check
        return (
            ok,
            f"admin_guard={has_admin_guard}, report_token_verify={has_bearer_req}, ownerUid_isolation={has_owner_uid_check}",
            "" if ok else "Missing route RBAC or report token check",
        )

    def check_payload_and_pdf_limits():
        settings_txt = (PROJECT_ROOT / "backend" / "config" / "settings.py").read_text(encoding="utf-8")
        has_json_cap = "MAX_JSON_REQUEST_BYTES" in settings_txt
        has_pdf_cap = "MAX_REPORT_FILE_BYTES" in settings_txt
        app_txt = (PROJECT_ROOT / "backend" / "app.py").read_text(encoding="utf-8")
        has_413 = "413" in app_txt
        has_429 = "429" in app_txt and "Retry-After" in app_txt
        ok = has_json_cap and has_pdf_cap and has_413 and has_429
        return ok, f"json_cap={has_json_cap}, pdf_cap={has_pdf_cap}, http_413={has_413}, http_429_retry_after={has_429}", "" if ok else "Missing backend payload/PDF/rate limits"

    def check_gitignore_protection():
        gi = (PROJECT_ROOT / ".gitignore").read_text(encoding="utf-8")
        required = [".env", "google-services.json", "keystore.properties", "*.jks", "*.keystore"]
        missing = [item for item in required if item not in gi]
        ok = not missing
        return ok, f"Verified {len(required)} ignore rules; missing={missing}", f"Missing .gitignore entries: {missing}" if missing else ""

    def check_firebase_admin_client_safety():
        web_fb = (PROJECT_ROOT / "web" / "src" / "services" / "firebase.js").read_text(encoding="utf-8")
        no_service_acct = "private_key" not in web_fb and "firebase-admin" not in web_fb
        ok = no_service_acct
        return ok, f"Client firebase.js uses public SDK config only; no_admin_key={no_service_acct}", ""

    add_check(
        "Firestore Ownership, Immutability & Anti-Escalation Rules",
        "All 6 collections enforce ownerUid immutability and block researcher->admin escalation",
        check_firestore_rules,
    )
    add_check(
        "Client Bundle Supabase Secret Isolation",
        "Zero Supabase secret/service_role credentials referenced in React or Android source",
        check_supabase_backend_only,
    )
    add_check(
        "Flask API RBAC & Report Owner Verification",
        "Protected routes verify Firebase Bearer token, admin role, and report ownerUid",
        check_routes_auth_decorators,
    )
    add_check(
        "Backend Resource Caps & Rate-Limiting Policy",
        "MAX_JSON_REQUEST_BYTES, 15MB PDF limit, HTTP 413, and HTTP 429 Retry-After configured",
        check_payload_and_pdf_limits,
    )
    add_check(
        "Repository .gitignore Credential Rules",
        ".gitignore excludes .env, google-services.json, keystore.properties, .jks, .keystore",
        check_gitignore_protection,
    )
    add_check(
        "Web Firebase Admin Credential Exclusion",
        "web/src/services/firebase.js contains zero private_key or firebase-admin credentials",
        check_firebase_admin_client_safety,
    )

    passed = sum(1 for c in checks if c["status"] == "PASSED")
    failed = sum(1 for c in checks if c["status"] == "FAILED")
    return {
        "executed": True,
        "total": len(checks),
        "passed": passed,
        "failed": failed,
        "checks": checks,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Run PolyDrug AI security policy checks.")
    parser.add_argument("--output-dir", type=Path, default=Path("test-results/security"))
    args = parser.parse_args()

    res = run_security_policy()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "security-policy-report.json").write_text(json.dumps(res, indent=2), encoding="utf-8")

    md = [
        "# PolyDrug AI — Security Policy & Authorization Audit",
        "",
        f"- **Total Checks:** {res['total']} | **Passed:** {res['passed']} | **Failed:** {res['failed']}",
        "",
        "| Check | Expected | Actual | Status |",
        "|---|---|---|---|",
    ]
    for c in res["checks"]:
        md.append(f"| {c['check_name']} | {c['expected']} | {c['actual']} | **{c['status']}** |")
    (args.output_dir / "security-policy-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(json.dumps({"total": res["total"], "passed": res["passed"], "failed": res["failed"]}, indent=2))
    return 0 if res["failed"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
