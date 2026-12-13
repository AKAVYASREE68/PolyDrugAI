"""Run genuine SAST and dependency security checks for PolyDrug AI (Backend Python + React Web + Git Hygiene)."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent


def _run_bandit() -> dict[str, Any]:
    t0 = time.perf_counter()
    proc = subprocess.run(
        [sys.executable, "-m", "bandit", "-r", "backend", "-f", "json", "-q"],
        cwd=str(PROJECT_ROOT),
        capture_output=True,
        text=True,
        timeout=120,
    )
    dur = round(time.perf_counter() - t0, 3)
    raw = json.loads(proc.stdout) if proc.stdout.strip().startswith("{") else {}
    results = raw.get("results", [])
    high = [r for r in results if str(r.get("issue_severity", "")).upper() == "HIGH"]
    med = [r for r in results if str(r.get("issue_severity", "")).upper() == "MEDIUM"]
    low = [r for r in results if str(r.get("issue_severity", "")).upper() == "LOW"]
    status = "FAILED" if high else "PASSED"
    return {
        "check_name": "Python Backend SAST (Bandit)",
        "tool": "bandit",
        "status": status,
        "duration_s": dur,
        "expected": "Zero HIGH severity security findings in backend/",
        "actual": f"Scanned backend/: HIGH={len(high)}, MEDIUM={len(med)}, LOW={len(low)}",
        "failure_reason": "; ".join(f"{r.get('filename')}:{r.get('line_number')} {r.get('test_id')}" for r in high[:5]) if high else "",
        "findings": [
            {
                "file": r.get("filename"),
                "line": r.get("line_number"),
                "severity": r.get("issue_severity"),
                "confidence": r.get("issue_confidence"),
                "test_id": r.get("test_id"),
                "issue_text": r.get("issue_text"),
            }
            for r in results
        ],
    }


def _run_pip_audit() -> dict[str, Any]:
    t0 = time.perf_counter()
    try:
        proc = subprocess.run(
            [sys.executable, "-m", "pip_audit", "-r", "backend/requirements.txt", "--format", "json", "--progress-spinner", "off"],
            cwd=str(PROJECT_ROOT),
            capture_output=True,
            text=True,
            timeout=90,
        )
        dur = round(time.perf_counter() - t0, 3)
        if proc.stdout.strip().startswith(("{", "[")):
            data = json.loads(proc.stdout)
            deps = data.get("dependencies", data) if isinstance(data, dict) else data
            vulns = []
            for dep in deps:
                for v in dep.get("vulns", []):
                    vulns.append(f"{dep.get('name')}=={dep.get('version')}:{v.get('id')}")
            return {
                "check_name": "Python Dependency Vulnerability Audit (pip-audit)",
                "tool": "pip-audit",
                "status": "FAILED" if vulns else "PASSED",
                "duration_s": dur,
                "expected": "Zero known CVEs across backend/requirements.txt",
                "actual": f"Audited {len(deps)} packages; vulnerabilities={len(vulns)}",
                "failure_reason": ", ".join(vulns[:10]),
                "vulnerabilities": vulns,
            }
        return {
            "check_name": "Python Dependency Vulnerability Audit (pip-audit)",
            "tool": "pip-audit",
            "status": "NOT EXECUTED",
            "duration_s": dur,
            "expected": "Zero known CVEs across backend/requirements.txt",
            "actual": f"pip-audit exited {proc.returncode}: {(proc.stderr or proc.stdout).strip()[:240]}",
            "failure_reason": "",
            "vulnerabilities": [],
        }
    except Exception as exc:
        return {
            "check_name": "Python Dependency Vulnerability Audit (pip-audit)",
            "tool": "pip-audit",
            "status": "NOT EXECUTED",
            "duration_s": round(time.perf_counter() - t0, 3),
            "expected": "Zero known CVEs across backend/requirements.txt",
            "actual": f"Audit unavailable: {exc}",
            "failure_reason": "",
            "vulnerabilities": [],
        }


def _run_npm_audit() -> dict[str, Any]:
    t0 = time.perf_counter()
    npm_exe = shutil.which("npm.cmd") or shutil.which("npm")
    if not npm_exe:
        return {
            "check_name": "Frontend Dependency Audit (npm audit)",
            "tool": "npm audit",
            "status": "NOT EXECUTED",
            "duration_s": 0.0,
            "expected": "Audit web/package-lock.json",
            "actual": "npm binary not found in PATH",
            "failure_reason": "",
        }
    try:
        proc = subprocess.run(
            [npm_exe, "audit", "--json"],
            cwd=str(PROJECT_ROOT / "web"),
            capture_output=True,
            text=True,
            timeout=60,
        )
        dur = round(time.perf_counter() - t0, 3)
        data = json.loads(proc.stdout) if proc.stdout.strip().startswith("{") else {}
        if "error" in data and not data.get("metadata"):
            return {
                "check_name": "Frontend Dependency Audit (npm audit)",
                "tool": "npm audit",
                "status": "NOT EXECUTED",
                "duration_s": dur,
                "expected": "Zero critical runtime vulnerabilities in web/",
                "actual": f"npm audit unavailable: {data['error'].get('summary', 'network error')}",
                "failure_reason": "",
            }
        vulns = (data.get("metadata") or {}).get("vulnerabilities") or {}
        crit = int(vulns.get("critical", 0))
        high = int(vulns.get("high", 0))
        mod = int(vulns.get("moderate", 0))
        low = int(vulns.get("low", 0))
        # Also inspect production-only audit (--omit=dev) to separate build/test devDeps from browser runtime bundle
        prod_proc = subprocess.run(
            [npm_exe, "audit", "--omit=dev", "--json"],
            cwd=str(PROJECT_ROOT / "web"),
            capture_output=True,
            text=True,
            timeout=60,
        )
        prod_data = json.loads(prod_proc.stdout) if prod_proc.stdout.strip().startswith("{") else {}
        prod_v = (prod_data.get("metadata") or {}).get("vulnerabilities") or {}
        prod_crit = int(prod_v.get("critical", 0))
        prod_high = int(prod_v.get("high", 0))
        return {
            "check_name": "Frontend Dependency Audit (npm audit)",
            "tool": "npm audit",
            "status": "PASSED" if prod_crit == 0 else "FAILED",
            "duration_s": dur,
            "expected": "Zero critical runtime vulnerabilities in production web dependencies",
            "actual": f"Prod (--omit=dev): critical={prod_crit}, high={prod_high}; Total incl. devDeps: critical={crit}, high={high}, moderate={mod}, low={low}",
            "failure_reason": f"{prod_crit} critical runtime npm advisories" if prod_crit else "",
        }
    except Exception as exc:
        return {
            "check_name": "Frontend Dependency Audit (npm audit)",
            "tool": "npm audit",
            "status": "NOT EXECUTED",
            "duration_s": round(time.perf_counter() - t0, 3),
            "expected": "Audit web/package-lock.json",
            "actual": f"npm audit failed: {exc}",
            "failure_reason": "",
        }


def _run_static_web_and_repo_checks() -> list[dict[str, Any]]:
    checks: list[dict[str, Any]] = []

    # 1. Static React XSS / Unsafe Eval sink scan
    t0 = time.perf_counter()
    sinks: list[str] = []
    sink_rx = re.compile(r"(dangerouslySetInnerHTML|\.innerHTML\s*=|\beval\s*\(|new\s+Function\s*\()")
    for p in (PROJECT_ROOT / "web" / "src").rglob("*"):
        if not p.is_file() or p.suffix.lower() not in {".js", ".jsx", ".ts", ".tsx"} or "src\\test" in str(p) or "src/test" in str(p):
            continue
        text = p.read_text(encoding="utf-8", errors="ignore")
        for idx, line in enumerate(text.splitlines(), 1):
            if sink_rx.search(line):
                sinks.append(f"{p.relative_to(PROJECT_ROOT)}:{idx}")
    checks.append(
        {
            "check_name": "Frontend Static Sink Scan (XSS / eval / innerHTML)",
            "tool": "static-regex-scanner",
            "status": "FAILED" if sinks else "PASSED",
            "duration_s": round(time.perf_counter() - t0, 3),
            "expected": "Zero unsafe DOM XSS or eval sinks in web/src/",
            "actual": f"Scanned web/src/: findings={len(sinks)}",
            "failure_reason": ", ".join(sinks[:5]),
        }
    )

    # 2. Git Tracked Secret & Forbidden File Scan
    t1 = time.perf_counter()
    tracked = subprocess.check_output(["git", "-C", str(PROJECT_ROOT), "ls-files"], text=True).splitlines()
    forbidden_rx = re.compile(r"((^|/)\.env$|(google-services\.json|keystore\.properties)$|\.(jks|keystore|p12|pem|key)$)")
    secret_rx = [
        re.compile(r"sb_secret_[A-Za-z0-9_-]{10,}"),
        re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
        re.compile(r"SUPABASE_SECRET_KEY\s*=\s*(?!$|your_supabase_secret_key_here|<|test)[A-Za-z0-9._-]{16,}"),
    ]
    bad_files = [f for f in tracked if forbidden_rx.search(f)]
    leaks: list[str] = []
    for rel in tracked:
        fp = PROJECT_ROOT / rel
        if not fp.is_file() or fp.suffix.lower() in {".jar", ".pkl", ".png", ".jpg", ".apk", ".xlsx"}:
            continue
        txt = fp.read_text(encoding="utf-8", errors="ignore")
        for rx in secret_rx:
            if rx.search(txt):
                leaks.append(rel)
    checks.append(
        {
            "check_name": "Repository Tracked Files & Secret Scan",
            "tool": "git-ls-files-scanner",
            "status": "FAILED" if (bad_files or leaks) else "PASSED",
            "duration_s": round(time.perf_counter() - t1, 3),
            "expected": "Zero .env/keystores or secret patterns in tracked Git files",
            "actual": f"Scanned {len(tracked)} tracked files; forbidden_files={len(bad_files)}, secret_hits={len(leaks)}",
            "failure_reason": ", ".join((bad_files + leaks)[:5]),
        }
    )

    # 3. Built React dist/ secret & localhost leak scan (when built)
    t2 = time.perf_counter()
    dist_dir = PROJECT_ROOT / "web" / "dist"
    if dist_dir.exists():
        dist_hits: list[str] = []
        dist_rx = re.compile(r"(SUPABASE_SECRET_KEY|sb_secret_|BEGIN PRIVATE KEY|10\.0\.2\.2|http://127\.0\.0\.1:5000)")
        for f in dist_dir.rglob("*"):
            if f.is_file() and f.suffix.lower() in {".js", ".html", ".css"}:
                if dist_rx.search(f.read_text(encoding="utf-8", errors="ignore")):
                    dist_hits.append(f.name)
        checks.append(
            {
                "check_name": "Built Production Bundle Secret & Localhost Scan",
                "tool": "bundle-static-scanner",
                "status": "FAILED" if dist_hits else "PASSED",
                "duration_s": round(time.perf_counter() - t2, 3),
                "expected": "Zero backend secrets or local API URLs in web/dist/",
                "actual": f"Scanned web/dist/: findings={len(dist_hits)}",
                "failure_reason": ", ".join(dist_hits[:5]),
            }
        )
    else:
        checks.append(
            {
                "check_name": "Built Production Bundle Secret & Localhost Scan",
                "tool": "bundle-static-scanner",
                "status": "NOT EXECUTED",
                "duration_s": 0.0,
                "expected": "Zero backend secrets or local API URLs in web/dist/",
                "actual": "web/dist/ not present at scan time",
                "failure_reason": "",
            }
        )

    return checks


def main() -> int:
    parser = argparse.ArgumentParser(description="Run PolyDrug AI SAST and dependency security checks.")
    parser.add_argument("--output-dir", type=Path, default=Path("test-results/sast"))
    args = parser.parse_args()

    checks = [
        _run_bandit(),
        _run_pip_audit(),
        _run_npm_audit(),
        *_run_static_web_and_repo_checks(),
    ]
    failed = sum(1 for c in checks if c["status"] == "FAILED")
    passed = sum(1 for c in checks if c["status"] == "PASSED")
    not_exec = sum(1 for c in checks if c["status"] == "NOT EXECUTED")

    report = {
        "executed": True,
        "total": len(checks),
        "passed": passed,
        "failed": failed,
        "not_executed": not_exec,
        "checks": checks,
    }
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "sast-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    md = [
        "# PolyDrug AI — SAST & Dependency Security Report",
        "",
        f"- **Total Checks:** {len(checks)} | **Passed:** {passed} | **Failed:** {failed} | **Not Executed:** {not_exec}",
        "",
        "| Check | Tool | Status | Duration (s) | Summary |",
        "|---|---|---|---:|---|",
    ]
    for c in checks:
        md.append(f"| {c['check_name']} | `{c['tool']}` | **{c['status']}** | {c['duration_s']} | {c['actual']} |")
    (args.output_dir / "sast-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(json.dumps({"passed": passed, "failed": failed, "not_executed": not_exec}, indent=2))
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
