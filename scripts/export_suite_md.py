"""Export clean human-readable Markdown reports for Backend Pytest, Vitest, and Android Gradle JUnit outputs."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import xml.etree.ElementTree as ET


def export_junit_md(xml_paths: list[Path], out_md: Path, title: str, extra_notes: list[str] | None = None) -> None:
    rows: list[tuple[str, str, str, float, str]] = []
    for xp in xml_paths:
        if not xp.exists():
            continue
        tree = ET.parse(xp)
        for tc in tree.getroot().iter("testcase"):
            name = tc.attrib.get("name", "unknown")
            cls = tc.attrib.get("classname", "suite").split(".")[-1]
            dur = float(tc.attrib.get("time", "0") or 0.0)
            fail = tc.find("failure")
            err = tc.find("error")
            skip = tc.find("skipped")
            if fail is not None:
                st = "FAILED"
                detail = (fail.attrib.get("message", "") or (fail.text or "")).strip()[:200]
            elif err is not None:
                st = "ERROR"
                detail = (err.attrib.get("message", "") or (err.text or "")).strip()[:200]
            elif skip is not None:
                st = "SKIPPED"
                detail = (skip.attrib.get("message", "") or "Skipped").strip()[:200]
            else:
                st = "PASSED"
                detail = "ok"
            rows.append((cls, name, st, dur, detail))

    passed = sum(1 for r in rows if r[2] == "PASSED")
    failed = sum(1 for r in rows if r[2] in ("FAILED", "ERROR"))
    skipped = sum(1 for r in rows if r[2] == "SKIPPED")

    lines = [
        f"# {title}",
        "",
        f"- **Total:** {len(rows)} | **Passed:** {passed} | **Failed:** {failed} | **Skipped:** {skipped}",
        *(extra_notes or []),
        "",
        "| Module / Class | Test Name | Status | Duration (s) | Notes |",
        "|---|---|---|---:|---|",
    ]
    for cls, name, st, dur, detail in rows:
        lines.append(f"| `{cls}` | `{name}` | **{st}** | {dur:.4f} | {detail} |")
    out_md.parent.mkdir(parents=True, exist_ok=True)
    out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")


def export_vitest_md(json_path: Path, out_md: Path) -> None:
    rows: list[tuple[str, str, str, float, str]] = []
    if json_path.exists():
        data = json.loads(json_path.read_text(encoding="utf-8"))
        for suite in data.get("testResults", []):
            sname = Path(suite.get("name", "vitest")).name
            for a in suite.get("assertionResults", []):
                raw = str(a.get("status", "failed")).lower()
                st = "PASSED" if raw == "passed" else ("SKIPPED" if raw in ("skipped", "pending", "todo") else "FAILED")
                dur = float(a.get("duration") or 0.0) / 1000.0
                fails = a.get("failureMessages") or []
                note = str(fails[0])[:180].replace("\n", " ") if fails else "ok"
                rows.append((sname, str(a.get("title", "unknown")), st, dur, note))

    passed = sum(1 for r in rows if r[2] == "PASSED")
    failed = sum(1 for r in rows if r[2] == "FAILED")
    skipped = sum(1 for r in rows if r[2] == "SKIPPED")
    lines = [
        "# PolyDrug AI — React Vitest Frontend Test Report",
        "",
        f"- **Total:** {len(rows)} | **Passed:** {passed} | **Failed:** {failed} | **Skipped:** {skipped}",
        "",
        "| Spec File | Test Case | Status | Duration (s) | Notes |",
        "|---|---|---|---:|---|",
    ]
    for sname, title, st, dur, note in rows:
        lines.append(f"| `{sname}` | {title} | **{st}** | {dur:.4f} | {note} |")
    out_md.parent.mkdir(parents=True, exist_ok=True)
    out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("kind", choices=["junit", "vitest"])
    parser.add_argument("--input", type=Path, action="append", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--title", type=str, default="PolyDrug AI Test Suite")
    args = parser.parse_args()

    if args.kind == "junit":
        export_junit_md(args.input, args.output, args.title)
    else:
        export_vitest_md(args.input[0], args.output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
