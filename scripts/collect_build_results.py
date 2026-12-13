"""Verify and summarize real build outputs for PolyDrug AI (Backend ML engine, React Vite dist, Android APK)."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
import time
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def collect_builds(
    web_dist: Path,
    android_apk: Path | None,
    android_xml_dir: Path | None,
    check_backend: bool = True,
) -> dict[str, Any]:
    builds: list[dict[str, Any]] = []

    # 1. Backend Flask app + 7 original ML model artifacts load verification
    if check_backend:
        t0 = time.perf_counter()
        try:
            from backend.app import create_app

            app = create_app()
            client = app.test_client()
            resp = client.get("/api/health")
            payload = resp.get_json() or {}
            loaded = int(payload.get("models_loaded", 0) or 0)
            total = int(payload.get("total_models", 0) or 0)
            ok = resp.status_code == 200 and loaded == 7 and total == 7
            builds.append(
                {
                    "name": "Backend Flask App & 7 Original ML Models Load",
                    "suite": "Build Results",
                    "status": "PASSED" if ok else "FAILED",
                    "duration_s": round(time.perf_counter() - t0, 3),
                    "expected": "HTTP 200 /api/health with models_loaded=7/7",
                    "actual": f"HTTP {resp.status_code}, models_loaded={loaded}/{total}, default={payload.get('default_model')}",
                    "failure_reason": "" if ok else "Backend failed to load all 7 ML models",
                    "reference": "backend/app.py",
                }
            )
        except Exception as exc:
            builds.append(
                {
                    "name": "Backend Flask App & 7 Original ML Models Load",
                    "suite": "Build Results",
                    "status": "FAILED",
                    "duration_s": round(time.perf_counter() - t0, 3),
                    "expected": "HTTP 200 /api/health with models_loaded=7/7",
                    "actual": f"Exception: {exc}",
                    "failure_reason": str(exc),
                    "reference": "backend/app.py",
                }
            )

    # 2. React Vite production build output check
    t0 = time.perf_counter()
    index_html = web_dist / "index.html"
    if index_html.exists():
        assets = list((web_dist / "assets").glob("*")) if (web_dist / "assets").exists() else []
        total_bytes = sum(f.stat().st_size for f in web_dist.rglob("*") if f.is_file())
        builds.append(
            {
                "name": "React + Vite Production Bundle (web/dist)",
                "suite": "Build Results",
                "status": "PASSED",
                "duration_s": round(time.perf_counter() - t0, 4),
                "expected": "web/dist/index.html + asset chunks generated cleanly",
                "actual": f"index.html ({index_html.stat().st_size} B), asset_files={len(assets)}, total_bytes={total_bytes}",
                "failure_reason": "",
                "reference": str(index_html),
            }
        )
    else:
        builds.append(
            {
                "name": "React + Vite Production Bundle (web/dist)",
                "suite": "Build Results",
                "status": "FAILED",
                "duration_s": round(time.perf_counter() - t0, 4),
                "expected": "web/dist/index.html + asset chunks generated cleanly",
                "actual": f"Missing {index_html}",
                "failure_reason": "React production dist directory not found",
                "reference": str(web_dist),
            }
        )

    # 3. Android Debug APK build artifact check
    t0 = time.perf_counter()
    if android_apk and android_apk.exists() and android_apk.stat().st_size > 0:
        size_b = android_apk.stat().st_size
        digest = _sha256(android_apk)
        builds.append(
            {
                "name": "Android Native Debug APK Build (assembleDebug)",
                "suite": "Build Results",
                "status": "PASSED",
                "duration_s": round(time.perf_counter() - t0, 4),
                "expected": "Non-empty unsigned development APK + valid SHA-256",
                "actual": f"{android_apk.name} ({size_b:,} bytes), sha256={digest[:16]}...",
                "failure_reason": "",
                "reference": str(android_apk),
            }
        )
    else:
        builds.append(
            {
                "name": "Android Native Debug APK Build (assembleDebug)",
                "suite": "Build Results",
                "status": "FAILED",
                "duration_s": round(time.perf_counter() - t0, 4),
                "expected": "Non-empty unsigned development APK + valid SHA-256",
                "actual": f"Missing APK at {android_apk}",
                "failure_reason": "Android debug APK not built",
                "reference": str(android_apk or "android/app/build/outputs/apk/debug/app-debug.apk"),
            }
        )

    # 4. Android JUnit XML output presence check
    t0 = time.perf_counter()
    xml_files = list(android_xml_dir.glob("TEST-*.xml")) if (android_xml_dir and android_xml_dir.exists()) else []
    if xml_files:
        builds.append(
            {
                "name": "Android JUnit XML Test Report Generation",
                "suite": "Build Results",
                "status": "PASSED",
                "duration_s": round(time.perf_counter() - t0, 4),
                "expected": "At least one TEST-*.xml generated by Gradle testDebugUnitTest",
                "actual": f"{len(xml_files)} XML report(s): {', '.join(f.name for f in xml_files)}",
                "failure_reason": "",
                "reference": str(android_xml_dir),
            }
        )
    else:
        builds.append(
            {
                "name": "Android JUnit XML Test Report Generation",
                "suite": "Build Results",
                "status": "FAILED",
                "duration_s": round(time.perf_counter() - t0, 4),
                "expected": "At least one TEST-*.xml generated by Gradle testDebugUnitTest",
                "actual": f"No TEST-*.xml found in {android_xml_dir}",
                "failure_reason": "Gradle unit test XML missing",
                "reference": str(android_xml_dir or "android/app/build/test-results/testDebugUnitTest"),
            }
        )

    # 5. Android Production Signed Release APK/AAB (honestly NOT EXECUTED - no keystore)
    builds.append(
        {
            "name": "Android Production Release Signing (APK/AAB)",
            "suite": "Build Results",
            "status": "NOT EXECUTED",
            "duration_s": 0.0,
            "expected": "Signed release APK/AAB using secure release keystore",
            "actual": "Release signing keystore not configured; only unsigned development debug APK built",
            "failure_reason": "",
            "reference": "android/app/build.gradle.kts",
        }
    )

    passed = sum(1 for b in builds if b["status"] == "PASSED")
    failed = sum(1 for b in builds if b["status"] == "FAILED")
    not_exec = sum(1 for b in builds if b["status"] == "NOT EXECUTED")
    return {
        "executed": True,
        "total": len(builds),
        "passed": passed,
        "failed": failed,
        "not_executed": not_exec,
        "builds": builds,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Collect genuine PolyDrug AI build verification metadata.")
    parser.add_argument("--web-dist", type=Path, default=Path("web/dist"))
    parser.add_argument("--android-apk", type=Path, default=Path("android/app/build/outputs/apk/debug/app-debug.apk"))
    parser.add_argument("--android-xml-dir", type=Path, default=Path("android/app/build/test-results/testDebugUnitTest"))
    parser.add_argument("--skip-backend", action="store_true")
    parser.add_argument("--output-dir", type=Path, default=Path("test-results/build"))
    args = parser.parse_args()

    res = collect_builds(
        web_dist=args.web_dist,
        android_apk=args.android_apk,
        android_xml_dir=args.android_xml_dir,
        check_backend=not args.skip_backend,
    )
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "build-results.json").write_text(json.dumps(res, indent=2), encoding="utf-8")

    md = [
        "# PolyDrug AI — Build Verification Report",
        "",
        f"- **Total:** {res['total']} | **Passed:** {res['passed']} | **Failed:** {res['failed']} | **Not Executed:** {res['not_executed']}",
        "",
        "| Target | Expected | Actual | Status |",
        "|---|---|---|---|",
    ]
    for b in res["builds"]:
        md.append(f"| {b['name']} | {b['expected']} | {b['actual']} | **{b['status']}** |")
    (args.output_dir / "build-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(json.dumps({"total": res["total"], "passed": res["passed"], "failed": res["failed"], "not_executed": res["not_executed"]}, indent=2))
    return 0 if res["failed"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
