#!/usr/bin/env python3
"""Basic local secret scan (S7-07, TRU-A6). Standard library only.

Usage:
  python scripts/scan_secrets.py            # scan the repository
  python scripts/scan_secrets.py PATH...    # scan specific files or folders
  python scripts/scan_secrets.py --self-test  # plant a fake key in a temp file and prove detection

Never prints matched secret values: only file, line and rule name.
Exit code 0 = clean, 1 = findings, 2 = self-test failure.
"""

from __future__ import annotations

import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {
    ".git", ".venv", "node_modules", ".next", "out", "__pycache__", ".mypy_cache", ".ruff_cache",
    ".pytest_cache", "coverage", "playwright-report", "test-results", "evidence",
}
SKIP_FILES = {"package-lock.json", "scan_secrets.py"}  # this file contains the patterns themselves
TEXT_SUFFIXES = {
    ".py", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".yml", ".yaml", ".toml", ".ini",
    ".css", ".html", ".txt", ".example", ".cfg", ".mako", ".sql", ".svg", "",
}

RULES: list[tuple[str, re.Pattern[str]]] = [
    ("openai-style key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}")),
    ("aws access key id", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("private key block", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("slack token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}")),
    ("github token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}")),
    ("google api key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}")),
    ("jwt", re.compile(r"\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}")),
    (
        "credential assignment",
        re.compile(
            r"""(?i)\b(api[_-]?key|secret|token|password|passwd)\b\s*[:=]\s*['"][A-Za-z0-9/_+=.-]{16,}['"]"""
        ),
    ),
    ("url with credentials", re.compile(r"[a-z]+://[^/\s:@]+:[^/\s:@]{3,}@[^/\s]+")),
]
# Values that are obviously placeholders or test fixtures.
ALLOW = re.compile(
    r"(?i)(placeholder|not[-_ ]?a[-_ ]?real|example|changeme|test-only|e2e-only|dev-only|dummy|x{6,})"
)


def iter_files(paths: list[Path]):
    for base in paths:
        if base.is_file():
            yield base
            continue
        for p in base.rglob("*"):
            if any(part in SKIP_DIRS for part in p.parts) or not p.is_file():
                continue
            if p.name in SKIP_FILES:
                continue
            # .env files are secrets holders: report their existence rather than reading values
            if p.suffix.lower() in TEXT_SUFFIXES or p.name.startswith(".env"):
                yield p


def scan_file(path: Path) -> list[tuple[int, str]]:
    findings: list[tuple[int, str]] = []
    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return findings
    for lineno, line in enumerate(text.splitlines(), 1):
        for name, rule in RULES:
            m = rule.search(line)
            if m and not ALLOW.search(line):
                findings.append((lineno, name))
    return findings


def scan(paths: list[Path]) -> int:
    total = 0
    for f in iter_files(paths):
        if f.name.startswith(".env") and f.name != ".env.example":
            # present on disk is fine (git-ignored); content is never read or printed
            continue
        for lineno, name in scan_file(f):
            rel = f.relative_to(ROOT) if f.is_relative_to(ROOT) else f
            print(f"FINDING {rel}:{lineno}: {name}")
            total += 1
    return total


def self_test() -> int:
    with tempfile.TemporaryDirectory() as tmp:
        probe = Path(tmp) / "planted.txt"
        # built at runtime so this file itself never contains a key-shaped literal
        probe.write_text("key = " + "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4" + "\n", encoding="utf-8")
        found = scan_file(probe)
        if not found:
            print("SELF-TEST FAILED: planted key was not detected")
            return 2
    print("SELF-TEST PASSED: planted key detected")
    return 0


def main(argv: list[str]) -> int:
    if "--self-test" in argv:
        return self_test()
    targets = [Path(a).resolve() for a in argv if not a.startswith("--")] or [ROOT]
    n = scan(targets)
    print(f"scan complete: {n} finding(s)")
    return 1 if n else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
