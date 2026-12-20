"""Stdlib HMAC-signed session token (DD-04, NOT APPROVED). Token vs relay (ORG-06) stays OPEN."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta


class TokenInvalid(Exception):
    pass


class TokenExpired(Exception):
    pass


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _sign(secret: str, payload_b64: str) -> str:
    mac = hmac.new(secret.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256)
    return _b64(mac.digest())


def issue_token(
    secret: str, session_id: str, ttl_minutes: int, now: datetime
) -> tuple[str, datetime]:
    expires_at = now.astimezone(UTC) + timedelta(minutes=ttl_minutes)
    payload = json.dumps(
        {"sid": session_id, "exp": int(expires_at.timestamp())}, separators=(",", ":")
    )
    payload_b64 = _b64(payload.encode("utf-8"))
    return f"{payload_b64}.{_sign(secret, payload_b64)}", expires_at


def verify_token(secret: str, token: str, now: datetime) -> str:
    """Return the session id, or raise TokenInvalid / TokenExpired."""
    try:
        payload_b64, signature = token.split(".", 1)
    except ValueError as exc:
        raise TokenInvalid() from exc
    if not hmac.compare_digest(signature, _sign(secret, payload_b64)):
        raise TokenInvalid()
    try:
        payload = json.loads(_unb64(payload_b64))
        sid = payload["sid"]
        exp = int(payload["exp"])
    except (ValueError, KeyError, TypeError) as exc:
        raise TokenInvalid() from exc
    if not isinstance(sid, str):
        raise TokenInvalid()
    if int(now.astimezone(UTC).timestamp()) >= exp:
        raise TokenExpired()
    return sid
