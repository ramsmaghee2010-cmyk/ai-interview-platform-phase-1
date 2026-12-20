"""DD-04 session token: signing, expiry, tamper detection."""

from datetime import UTC, datetime, timedelta

import pytest

from app.session.tokens import TokenExpired, TokenInvalid, issue_token, verify_token

NOW = datetime(2026, 1, 1, tzinfo=UTC)


def test_roundtrip() -> None:
    token, exp = issue_token("s", "sid-1", 10, NOW)
    assert verify_token("s", token, NOW + timedelta(minutes=9)) == "sid-1"
    assert exp == NOW + timedelta(minutes=10)


def test_expiry() -> None:
    token, _ = issue_token("s", "sid-1", 10, NOW)
    with pytest.raises(TokenExpired):
        verify_token("s", token, NOW + timedelta(minutes=10))


def test_tamper_and_wrong_secret() -> None:
    token, _ = issue_token("s", "sid-1", 10, NOW)
    payload, sig = token.split(".")
    with pytest.raises(TokenInvalid):
        verify_token("s", payload + "x." + sig, NOW)
    with pytest.raises(TokenInvalid):
        verify_token("other", token, NOW)
    with pytest.raises(TokenInvalid):
        verify_token("s", "garbage", NOW)
    with pytest.raises(TokenInvalid):
        verify_token("s", payload + ".AAAA", NOW)
