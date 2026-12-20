from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from app.api.deps import get_ctx
from app.content.roles import CUSTOM_ROLE_ID

router = APIRouter(tags=["roles"])


@router.get("/roles")
def list_roles(request: Request) -> dict[str, Any]:
    roles = get_ctx(request).store.list_roles()
    return {
        "roles": [
            {"id": r["id"], "label": r["label"], "description": r["description"]} for r in roles
        ],
        "custom_role_id": CUSTOM_ROLE_ID,
    }
