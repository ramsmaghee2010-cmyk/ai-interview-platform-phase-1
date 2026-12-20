"""OpenAPI contract, logging hygiene, data minimisation (S9-10, S7-09, S7-07)."""

from __future__ import annotations

import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.store.models import schema_summary
from tests.conftest import API, AUDIO_OK, INTERVIEW, PROFILE, start
from tests.integration.test_api_flow import consent

PHASE1_PATHS = {
    ("get", "/health"),
    ("get", "/config/public"),
    ("post", "/sessions"),
    ("get", "/sessions/{sid}"),
    ("put", "/sessions/{sid}/profile"),
    ("get", "/sessions/{sid}/level-suggestion"),
    ("get", "/consent-notice"),
    ("post", "/sessions/{sid}/consent"),
    ("post", "/sessions/{sid}/audio-check"),
    ("get", "/roles"),
    ("post", "/sessions/{sid}/interviews"),
    ("get", "/interviews/{iid}"),
    ("delete", "/sessions/{sid}/data"),
}


def test_openapi_contains_exactly_phase1_paths(client: TestClient) -> None:
    spec = client.app.openapi()  # type: ignore[attr-defined]
    found = {(m, p.removeprefix(API)) for p, ops in spec["paths"].items() for m in ops}
    assert found == PHASE1_PATHS  # nothing missing, nothing extra (no WebSocket/JD/report/etc.)
    schemas = spec["components"]["schemas"]
    assert set(schemas["ProfileIn"]["properties"]) >= {
        "name",
        "candidate_type",
        "years_experience",
        "target_roles",
        "key_skills",
        "selected_level",
    }
    assert set(schemas["ConsentIn"]["properties"]) == {"accepted", "notice_version"}
    assert set(schemas["AudioCheckIn"]["properties"]) == {
        "permission_granted",
        "input_level_detected",
        "speaker_test_played",
    }
    assert set(schemas["SessionCreated"]["properties"]) == {
        "session_id",
        "session_token",
        "expires_at",
        "consent_required",
    }


def test_logs_contain_no_pii_tokens_or_secrets(
    client: TestClient, capsys: pytest.CaptureFixture[str]
) -> None:
    sid, h = start(client)
    token = h["Authorization"].split()[1]
    client.put(f"{API}/sessions/{sid}/profile", headers=h, json=PROFILE)
    consent(client, sid, h)
    client.post(f"{API}/sessions/{sid}/audio-check", headers=h, json=AUDIO_OK)
    client.post(
        f"{API}/sessions/{sid}/interviews",
        headers=h,
        json={**INTERVIEW, "role_id": "custom", "custom_role": "Zebra Wrangler"},
    )
    client.get(f"{API}/sessions/{sid}/level-suggestion", params={"years": "2"}, headers=h)
    out = capsys.readouterr().out
    assert out.strip(), "expected request logs on stdout"
    for forbidden in (
        "Asha",
        "Example",
        "SQL",
        "Excel",
        "Zebra",
        token,
        "test-only-secret",
        "Bearer",
    ):
        assert forbidden not in out
    import json

    for line in out.strip().splitlines():
        rec = json.loads(line)
        assert {"ts", "level", "request_id", "method", "path", "status", "duration_ms"} <= set(rec)
        assert "?" not in rec["path"]
    assert any(json.loads(line).get("session_id") == sid for line in out.strip().splitlines())


def test_no_audio_table_column_or_write_path() -> None:
    """S7-09 data minimisation: no audio table/column; no file-write code under app/."""
    for table, cols in schema_summary().items():
        assert "audio" not in table
        for col in cols:
            if col == "audio_check":  # booleans only, validated by AudioCheckIn
                continue
            assert not re.search(r"audio|recording|wav|mp3|opus|webm|blob", col), (table, col)
    root = Path(__file__).resolve().parents[2] / "app"
    pattern = re.compile(
        r"""open\([^)]*['"][wax]b?\+?['"]|\.write_bytes\(|\.write_text\(|tempfile"""
    )
    for py in root.rglob("*.py"):
        text = py.read_text(encoding="utf-8")
        assert not pattern.search(text), f"file-write call in {py}"


def test_audio_check_stores_booleans_only(client: TestClient) -> None:
    sid, h = start(client)
    consent(client, sid, h)
    client.post(f"{API}/sessions/{sid}/audio-check", headers=h, json=AUDIO_OK)
    rec = client.app.state.ctx.store.get_session(sid)  # type: ignore[attr-defined]
    values = {k: v for k, v in rec["audio_check"].items() if k != "checked_at"}
    assert all(isinstance(v, bool) for v in values.values())


def test_no_secrets_in_source() -> None:
    root = Path(__file__).resolve().parents[2]
    key_like = re.compile(r"sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY")
    for py in (root / "app").rglob("*.py"):
        assert not key_like.search(py.read_text(encoding="utf-8")), py
