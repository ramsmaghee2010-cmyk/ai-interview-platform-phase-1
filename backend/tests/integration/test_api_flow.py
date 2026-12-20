"""Integration tests: in-process API, memory store. Story IDs in each docstring."""

from __future__ import annotations

from datetime import timedelta

from fastapi.testclient import TestClient

from app.content.consent import NOTICE_VERSION
from tests.conftest import API, AUDIO_OK, INTERVIEW, PROFILE, Clock, start


def consent(c: TestClient, sid: str, h: dict[str, str], accepted: bool = True):  # type: ignore[no-untyped-def]
    return c.post(
        f"{API}/sessions/{sid}/consent",
        headers=h,
        json={"accepted": accepted, "notice_version": NOTICE_VERSION},
    )


def err(r) -> dict:  # type: ignore[no-untyped-def]
    body = r.json()
    assert set(body) == {"error"}
    assert set(body["error"]) == {"code", "message", "recoverable", "retry_after_s", "field"}
    return body["error"]  # type: ignore[no-any-return]


def test_public_endpoints_and_headers(client: TestClient) -> None:
    """S9-01, S9-02, S0-04, S2-01: public endpoints need no token."""
    h = client.get(f"{API}/health")
    assert h.status_code == 200 and h.json()["providers_are_fake"] is True
    assert h.headers["x-request-id"]
    cfg = client.get(f"{API}/config/public").json()
    assert cfg["durations_minutes"] == [15, 30, 45]
    assert cfg["modes"] == {"role": True, "jd": False, "company_role": False}
    assert cfg["provider_mode"] == "fake" and cfg["build_label"] == "development"
    assert "secret" not in str(cfg).lower()
    n = client.get(f"{API}/consent-notice").json()
    assert n["retention"]["status"] == "UNSET" and n["status"] == "DRAFT_FOR_OWNER_APPROVAL"
    assert len(client.get(f"{API}/roles").json()["roles"]) == 6


def test_request_id_propagated(client: TestClient) -> None:
    r = client.get(f"{API}/health", headers={"X-Request-ID": "abcdef123456"})
    assert r.headers["x-request-id"] == "abcdef123456"
    r = client.get(f"{API}/health", headers={"X-Request-ID": "bad id!"})
    assert r.headers["x-request-id"] != "bad id!"


def test_happy_path(client: TestClient) -> None:
    """S0-01, S0-02, S0-04, S0-03, S2-01, S2-02, S2-04, S2-05."""
    sid, h = start(client)
    s = client.get(f"{API}/sessions/{sid}", headers=h).json()
    assert s["profile"] is None and s["consent"]["status"] == "not_asked"
    assert client.put(f"{API}/sessions/{sid}/profile", headers=h, json=PROFILE).status_code == 200
    assert consent(client, sid, h).json()["interview_allowed"] is True
    a = client.post(f"{API}/sessions/{sid}/audio-check", headers=h, json=AUDIO_OK)
    assert a.status_code == 200 and a.json()["passed"] is True
    r = client.post(f"{API}/sessions/{sid}/interviews", headers=h, json=INTERVIEW)
    assert r.status_code == 201
    body = r.json()
    assert body["config_version"] == "draft-0" and len(body["phases"]) == 5
    g = client.get(f"{API}/interviews/{body['interview_id']}", headers=h).json()
    assert g["status"] == "created" and g["config_snapshot"]["duration_minutes"] == 30
    s = client.get(f"{API}/sessions/{sid}", headers=h).json()
    assert s["profile"]["name"] == "Asha Example"
    assert s["audio_check"]["passed"] is True
    assert s["latest_interview_id"] == body["interview_id"]


def test_custom_role(client: TestClient) -> None:
    """S2-01: custom role is trimmed and validated."""
    sid, h = start(client)
    consent(client, sid, h)
    base = {**INTERVIEW, "role_id": "custom"}
    e = err(client.post(f"{API}/sessions/{sid}/interviews", headers=h, json=base))
    assert e["field"] == "custom_role"
    e = err(
        client.post(
            f"{API}/sessions/{sid}/interviews", headers=h, json={**base, "custom_role": "   "}
        )
    )
    assert e["code"] == "VALIDATION_FAILED"
    r = client.post(
        f"{API}/sessions/{sid}/interviews",
        headers=h,
        json={**base, "custom_role": "  Pastry Chef "},
    )
    assert r.status_code == 201
    snap = client.get(f"{API}/interviews/{r.json()['interview_id']}", headers=h).json()
    assert snap["config_snapshot"]["role"]["label"] == "Pastry Chef"
    bad = {**INTERVIEW, "role_id": "nope"}
    assert (
        err(client.post(f"{API}/sessions/{sid}/interviews", headers=h, json=bad))["field"]
        == "role_id"
    )


def test_consent_required_gates(client: TestClient) -> None:
    """S0-04 / FND-A3: CONSENT_REQUIRED before consent."""
    sid, h = start(client)
    a = client.post(f"{API}/sessions/{sid}/audio-check", headers=h, json=AUDIO_OK)
    assert a.status_code == 409 and err(a)["code"] == "CONSENT_REQUIRED"
    i = client.post(f"{API}/sessions/{sid}/interviews", headers=h, json=INTERVIEW)
    assert i.status_code == 409 and err(i)["code"] == "CONSENT_REQUIRED"


def test_decline_blocks_and_can_be_reversed(client: TestClient) -> None:
    """S0-04 / DD-18: decline keeps everything blocked; latest decision wins."""
    sid, h = start(client)
    r = consent(client, sid, h, accepted=False)
    assert r.status_code == 200 and r.json() == {
        **r.json(),
        "accepted": False,
        "interview_allowed": False,
    }
    assert (
        client.post(f"{API}/sessions/{sid}/audio-check", headers=h, json=AUDIO_OK).status_code
        == 409
    )
    assert (
        client.post(f"{API}/sessions/{sid}/interviews", headers=h, json=INTERVIEW).status_code
        == 409
    )
    assert client.get(f"{API}/sessions/{sid}", headers=h).json()["consent"]["status"] == "declined"
    assert consent(client, sid, h, accepted=True).json()["interview_allowed"] is True
    assert (
        client.post(f"{API}/sessions/{sid}/audio-check", headers=h, json=AUDIO_OK).status_code
        == 200
    )


def test_consent_wrong_notice_version(client: TestClient) -> None:
    sid, h = start(client)
    r = client.post(
        f"{API}/sessions/{sid}/consent", headers=h, json={"accepted": True, "notice_version": "x"}
    )
    assert r.status_code == 422 and err(r)["field"] == "notice_version"


def test_audio_check_failure_recorded(client: TestClient) -> None:
    sid, h = start(client)
    consent(client, sid, h)
    r = client.post(
        f"{API}/sessions/{sid}/audio-check",
        headers=h,
        json={**AUDIO_OK, "input_level_detected": False},
    )
    assert r.json()["passed"] is False
    r = client.post(
        f"{API}/sessions/{sid}/audio-check", headers=h, json={"permission_granted": True}
    )
    assert r.status_code == 422
    r = client.post(f"{API}/sessions/{sid}/audio-check", headers=h, json={**AUDIO_OK, "audio": "x"})
    assert r.status_code == 422  # unknown fields rejected: no audio payload can be submitted


def test_auth_errors(client: TestClient, clock: Clock) -> None:
    """S7-07 / API auth: UNAUTHENTICATED, FORBIDDEN, SESSION_EXPIRED."""
    sid, h = start(client)
    sid2, h2 = start(client)
    r = client.get(f"{API}/sessions/{sid}")
    assert r.status_code == 401 and err(r)["code"] == "UNAUTHENTICATED"
    r = client.get(f"{API}/sessions/{sid}", headers={"Authorization": "Bearer junk"})
    assert r.status_code == 401
    r = client.get(f"{API}/sessions/{sid}", headers=h2)
    assert r.status_code == 403 and err(r)["code"] == "FORBIDDEN"
    clock.advance(minutes=121)
    r = client.get(f"{API}/sessions/{sid}", headers=h)
    assert r.status_code == 410 and err(r)["code"] == "SESSION_EXPIRED"
    assert timedelta(minutes=0) == timedelta(0) and sid2


def test_interview_of_another_session_forbidden(client: TestClient) -> None:
    sid, h = start(client)
    sid2, h2 = start(client)
    consent(client, sid, h)
    iid = client.post(f"{API}/sessions/{sid}/interviews", headers=h, json=INTERVIEW).json()[
        "interview_id"
    ]
    assert client.get(f"{API}/interviews/{iid}", headers=h2).status_code == 403
    assert client.get(f"{API}/interviews/{iid}").status_code == 401
    assert client.get(f"{API}/interviews/not-a-uuid", headers=h).status_code == 404
    assert sid2


def test_disallowed_modes(client: TestClient) -> None:
    """DD-08: only mode 'role'."""
    sid, h = start(client)
    consent(client, sid, h)
    for mode in ("jd", "company_role", "other"):
        r = client.post(
            f"{API}/sessions/{sid}/interviews", headers=h, json={**INTERVIEW, "mode": mode}
        )
        assert r.status_code == 422
        e = err(r)
        assert e["code"] == "VALIDATION_FAILED" and e["field"] == "mode"


def test_interview_input_validation(client: TestClient) -> None:
    sid, h = start(client)
    consent(client, sid, h)
    for patch in ({"duration_minutes": 20}, {"level": "guru"}):
        r = client.post(f"{API}/sessions/{sid}/interviews", headers=h, json={**INTERVIEW, **patch})
        assert r.status_code == 422 and err(r)["code"] == "VALIDATION_FAILED"


def test_profile_validation(client: TestClient) -> None:
    """S0-02: validation on the server."""
    sid, h = start(client)
    url = f"{API}/sessions/{sid}/profile"
    cases = [
        ({"name": "   "}, "name"),
        ({"name": "x" * 81}, "name"),
        ({"candidate_type": "boss"}, "candidate_type"),
        ({"years_experience": -1}, "years_experience"),
        ({"years_experience": 51}, "years_experience"),
        ({"years_experience": 1.25}, "years_experience"),
        ({"years_experience": "abc"}, "years_experience"),
        ({"target_roles": []}, "target_roles"),
        ({"key_skills": []}, "key_skills"),
        ({"key_skills": [f"s{i}" for i in range(16)]}, "key_skills"),
        ({"selected_level": "king"}, "selected_level"),
    ]
    for patch, field in cases:
        r = client.put(url, headers=h, json={**PROFILE, **patch})
        assert r.status_code == 422, patch
        assert err(r)["field"] == field, patch
    r = client.put(
        url,
        headers=h,
        content=b"{not json",
    )
    assert r.status_code == 422 and err(r)["code"] == "VALIDATION_FAILED"
    ok = client.put(
        url,
        headers=h,
        json={**PROFILE, "key_skills": ["SQL", "sql", " Excel "], "selected_level": "junior"},
    ).json()
    assert ok["key_skills"] == ["SQL", "Excel"] and ok["selected_level"] == "junior"


def test_level_suggestion_endpoint(client: TestClient) -> None:
    """S0-02 / DR-13: boundary rule via the API."""
    sid, h = start(client)
    url = f"{API}/sessions/{sid}/level-suggestion"
    for years, bands, must in [
        ("0.5", ["fresher"], False),
        ("1", ["fresher", "junior"], True),
        ("1.5", ["junior"], False),
        ("3", ["junior", "mid"], True),
        ("5.9", ["mid"], False),
        ("6", ["mid", "senior"], True),
        ("6.5", ["senior"], False),
    ]:
        b = client.get(url, params={"years": years}, headers=h).json()
        assert b["bands"] == bands and b["must_choose"] is must and b["preselected"] is None
    for bad in ("abc", "-1", "1.55"):
        r = client.get(url, params={"years": bad}, headers=h)
        assert r.status_code == 422 and err(r)["field"] == "years"
    assert client.get(url, headers=h).status_code == 422


def test_delete_then_verify(client: TestClient) -> None:
    """S7-06 / TRU-A7: delete-then-verify; log holds counts only."""
    sid, h = start(client)
    client.put(f"{API}/sessions/{sid}/profile", headers=h, json=PROFILE)
    consent(client, sid, h)
    iid = client.post(f"{API}/sessions/{sid}/interviews", headers=h, json=INTERVIEW).json()[
        "interview_id"
    ]
    assert client.delete(f"{API}/sessions/{sid}/data", headers=h).status_code == 204
    r = client.get(f"{API}/sessions/{sid}", headers=h)
    assert r.status_code == 404 and err(r)["code"] == "NOT_FOUND"
    assert client.get(f"{API}/interviews/{iid}", headers=h).status_code == 404
    store = client.app.state.ctx.store  # type: ignore[attr-defined]
    log = store.deletion_log()
    assert len(log) == 1 and set(log[0]["counts"]) == {
        "sessions",
        "candidate_profiles",
        "consents",
        "interviews",
    }
    assert "Asha" not in str(log) and sid not in str(log)
    assert client.delete(f"{API}/sessions/{sid}/data", headers=h).status_code == 404


def test_sessions_independent(client: TestClient) -> None:
    sid1, h1 = start(client)
    sid2, h2 = start(client)
    client.put(f"{API}/sessions/{sid1}/profile", headers=h1, json=PROFILE)
    consent(client, sid1, h1)
    s2 = client.get(f"{API}/sessions/{sid2}", headers=h2).json()
    assert s2["profile"] is None and s2["consent"]["status"] == "not_asked"
    client.delete(f"{API}/sessions/{sid1}/data", headers=h1)
    assert client.get(f"{API}/sessions/{sid2}", headers=h2).status_code == 200


def test_not_found_and_method_envelopes(client: TestClient) -> None:
    r = client.get(f"{API}/nope")
    assert r.status_code == 404 and err(r)["code"] == "NOT_FOUND"
    r = client.post(f"{API}/health")
    assert r.status_code == 404 and err(r)["code"] == "NOT_FOUND"


def test_unhandled_exception_is_envelope(client: TestClient) -> None:
    """No stack trace or non-envelope body on crash."""
    from app.api import deps

    app = client.app
    original = app.state.ctx.store.list_roles  # type: ignore[attr-defined]

    def boom() -> list:  # type: ignore[type-arg]
        raise RuntimeError("secret-internal-detail")

    app.state.ctx.store.list_roles = boom  # type: ignore[attr-defined]
    try:
        r = client.get(f"{API}/roles")
    finally:
        app.state.ctx.store.list_roles = original  # type: ignore[attr-defined]
    assert r.status_code == 500 and err(r)["code"] == "INTERNAL_ERROR"
    assert "secret-internal-detail" not in r.text and "Traceback" not in r.text
    assert r.headers["x-request-id"] and deps


def test_cors_only_allowed_origins(client: TestClient) -> None:
    ok = client.get(f"{API}/health", headers={"Origin": "http://localhost:3000"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    bad = client.get(f"{API}/health", headers={"Origin": "http://evil.example"})
    assert "access-control-allow-origin" not in bad.headers
    pre = client.options(
        f"{API}/sessions",
        headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in pre.headers
