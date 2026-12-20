"""Alembic migration generates offline SQL (no database needed). PostgreSQL itself is UNVERIFIED."""

import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[2]


def test_alembic_upgrade_head_sql_generates() -> None:
    proc = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head", "--sql"],
        cwd=BACKEND,
        capture_output=True,
        text=True,
        env={"PATH": "", "DATABASE_URL": ""},
        check=False,
    )
    assert proc.returncode == 0, proc.stderr
    sql = proc.stdout
    for table in (
        "sessions",
        "candidate_profiles",
        "consents",
        "interviews",
        "role_catalog",
        "config_versions",
        "deletion_log",
    ):
        assert f"CREATE TABLE {table}" in sql
    assert "ON DELETE CASCADE" in sql
    assert "CREATE TABLE audio" not in sql and "recording" not in sql.lower()
