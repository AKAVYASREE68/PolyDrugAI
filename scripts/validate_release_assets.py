"""Validate release asset directory for safety, non-emptiness, and SHA-256 checksums."""

from __future__ import annotations

import argparse
import hashlib
from pathlib import Path
import re


FORBIDDEN_EXTENSIONS = {".env", ".pkl", ".jks", ".keystore", ".p12", ".pem", ".key"}
FORBIDDEN_NAMES = {"google-services.json", "keystore.properties", "standardized_df.pkl"}
SECRET_PATTERNS = [
    re.compile(r"sb_secret_[A-Za-z0-9_-]{10,}"),
    re.compile(r"eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}"),
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"SUPABASE_SECRET_KEY\s*=\s*(?!$|your_supabase_secret_key_here|<|test)[A-Za-z0-9._-]{16,}"),
]


def validate_directory(assets_dir: Path) -> list[str]:
    if not assets_dir.exists() or not assets_dir.is_dir():
        raise FileNotFoundError(f"Release assets directory missing: {assets_dir}")

    checksum_lines: list[str] = []
    validated: list[str] = []

    for path in sorted(p for p in assets_dir.iterdir() if p.is_file() and p.name != "SHA256SUMS.txt"):
        lname = path.name.lower()
        if lname in FORBIDDEN_NAMES or path.suffix.lower() in FORBIDDEN_EXTENSIONS or lname.startswith(".env"):
            raise ValueError(f"Forbidden sensitive/research artifact in release staging: {path.name}")
        if "service-account" in lname or "service_account" in lname:
            raise ValueError(f"Forbidden service account file in release staging: {path.name}")

        raw = path.read_bytes()
        if len(raw) == 0:
            raise ValueError(f"Empty release asset: {path.name}")

        if path.suffix.lower() in {".md", ".json", ".xml", ".txt", ".csv", ".html"}:
            text = raw.decode("utf-8", errors="ignore")
            for pat in SECRET_PATTERNS:
                if pat.search(text):
                    raise ValueError(f"Potential secret pattern matched in release asset: {path.name}")

        digest = hashlib.sha256(raw).hexdigest()
        checksum_lines.append(f"{digest}  {path.name}")
        validated.append(f"{path.name} ({len(raw)} bytes) sha256={digest}")

    if not validated:
        raise ValueError("No release assets found to publish.")

    (assets_dir / "SHA256SUMS.txt").write_text("\n".join(checksum_lines) + "\n", encoding="utf-8")
    return validated


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate PolyDrug AI release assets and generate SHA256SUMS.txt.")
    parser.add_argument("assets_dir", type=Path)
    args = parser.parse_args()
    items = validate_directory(args.assets_dir)
    print(f"Validated {len(items)} release assets cleanly:")
    for item in items:
        print(f"  - {item}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
