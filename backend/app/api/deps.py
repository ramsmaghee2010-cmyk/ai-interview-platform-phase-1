"""Shared request context and auth dependencies."""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi import Request

from app.config import Settings
from app.errors import forbidden, not_found, session_expired, unauthenticated
from app.providers.ports import Providers
from app.session.tokens import TokenExpired, TokenInvalid, verify_token
from app.store.base import Store

_UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


@dataclass
class AppContext:
    settings: Settings
    store: Store
    providers: Providers
    clock: Callable[[], datetime] = lambda: datetime.now(UTC)


def get_ctx(request: Request) -> AppContext:
    ctx: AppContext = request.app.state.ctx
    return ctx


def is_uuid(value: str) -> bool:
    return bool(_UUID_RE.match(value))


def token_session_id(request: Request) -> str:
    """Validate the bearer token and return the session id it names."""
    ctx = get_ctx(request)
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise unauthenticated()
    try:
        sid = verify_token(ctx.settings.session_secret, token.strip(), ctx.clock())
    except TokenExpired as exc:
        raise session_expired() from exc
    except TokenInvalid as exc:
        raise unauthenticated("Your session isn't valid. Please start again.") from exc
    request.state.session_id = sid
    return sid


def session_guard(sid: str, request: Request) -> str:
    """Path-session dependency: token must belong to {sid}; the session must exist."""
    token_sid = token_session_id(request)
    if token_sid != sid:
        raise forbidden()
    if not is_uuid(sid) or get_ctx(request).store.get_session(sid) is None:
        raise not_found("That session no longer exists. You can start a new one.")
    return sid
