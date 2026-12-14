"""CI quality gate validator ensuring all report artifacts exist and mandatory checks pass."""

from __future__ import annotations
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET


def main() -> int:
    reports_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("mobile-appium-tests/reports")
    required = [
        "Appium_Pytest_E2E_Report.html",
        "Appium_Pytest_E2E_Report.xlsx",
        "Appium_Pytest_E2E_Report.pdf",
        "appium-pytest-junit.xml",
        "appium-pytest-results.json",
    ]
    for name in required:
        target = reports_dir / name
        if not target.is_file() or target.stat().st_size <= 0:
            print(f"QUALITY GATE FAILED: Missing or empty required report '{target}'.")
            return 1

    ET.parse(reports_dir / "appium-pytest-junit.xml")
    data = json.loads((reports_dir / "appium-pytest-results.json").read_text(encoding="utf-8"))
    summary = data.get("summary", {})
    print("QA SUMMARY:", json.dumps(summary, indent=2))

    executed = int(summary.get("executed", 0))
    failed = int(summary.get("failed", 0))
    if executed < 60:
        print(f"QUALITY GATE FAILED: Executed test count {executed} < 60 minimum threshold.")
        return 1
    if failed > 0:
        print(f"QUALITY GATE FAILED: {failed} mandatory test(s) failed.")
        return 1
    print(f"QUALITY GATE PASSED: {summary.get('passed')}/{executed} executed passed ({summary.get('pass_rate_executed_pct')}%).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
