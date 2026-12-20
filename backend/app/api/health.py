from __future__ import annotations

from fastapi import APIRouter, Request

from app import constants as C
from app.api.deps import get_ctx
from app.api.schemas import HealthOut

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthOut)
def health(request: Request) -> HealthOut:
    ctx = get_ctx(request)
    return HealthOut(
        status="ok",
        version=C.APP_VERSION,
        providers_are_fake=ctx.providers.all_fake,
        store=ctx.store.name,
    )
