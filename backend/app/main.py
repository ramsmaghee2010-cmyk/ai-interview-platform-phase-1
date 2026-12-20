"""App factory, middleware, router registry and exception handlers.

Run:  uvicorn app.main:create_app --factory --port 8000

PHASE 2 EXTENSION POINT: add routers (ws/, engine/, evaluation/, report/) by appending to
ROUTER_REGISTRY. No existing router needs editing.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import constants as C
from app.api import config_public, consent, health, interviews, roles, sessions
from app.api.deps import AppContext
from app.config import Settings, load_settings_from_environment
from app.errors import ApiError, internal_error, not_found, validation_failed
from app.obs.logging import configure_logging
from app.obs.middleware import RequestContextMiddleware
from app.providers.factory import build_providers
from app.store import build_store

ROUTER_REGISTRY: list[APIRouter] = [
    health.router,
    config_public.router,
    consent.router,
    roles.router,
    sessions.router,
    interviews.router,
]


def _response(err: ApiError) -> JSONResponse:
    return JSONResponse(status_code=err.status, content=err.envelope())


def _field_from_loc(loc: tuple[Any, ...]) -> str | None:
    parts = [p for p in loc if isinstance(p, str)]
    if len(loc) >= 2 and loc[0] in ("body", "query") and parts[1:]:
        return parts[-1]
    return None


def create_app(settings: Settings | None = None, ctx: AppContext | None = None) -> FastAPI:
    settings = settings or (ctx.settings if ctx else load_settings_from_environment())
    configure_logging(settings.log_level)
    if ctx is None:
        providers = build_providers(settings)  # fails startup on an unsupported provider
        store = build_store(settings)
        ctx = AppContext(settings=settings, store=store, providers=providers)
    ctx.store.seed_reference_data(datetime.now(UTC))

    app = FastAPI(
        title="AI Interview Platform API (development build)",
        version=C.APP_VERSION,
        docs_url=None,
        redoc_url=None,
    )
    app.state.ctx = ctx

    for router in ROUTER_REGISTRY:
        app.include_router(router, prefix=C.API_PREFIX)

    @app.exception_handler(ApiError)
    async def _api_error(_: Request, exc: ApiError) -> JSONResponse:
        return _response(exc)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        first = exc.errors()[0] if exc.errors() else {}
        msg = str(first.get("msg", "")).removeprefix("Value error, ")
        field = _field_from_loc(tuple(first.get("loc", ())))
        if first.get("type") in ("json_invalid", "missing") and not field:
            msg = "That request wasn't in the format we expected."
        if first.get("type") == "missing":
            msg = "A required field is missing."
        return _response(
            validation_failed(msg or "Please check what you entered and try again.", field)
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        if exc.status_code in (404, 405):
            return _response(not_found("That isn't available."))
        return _response(internal_error())

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, __: Exception) -> JSONResponse:
        return _response(internal_error())

    # Middleware order: last added is outermost. CORS wraps everything (incl. error responses).
    app.add_middleware(RequestContextMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )
    return app
