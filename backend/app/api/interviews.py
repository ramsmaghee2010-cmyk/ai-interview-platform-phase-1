"""Interview set-up records (S2-01, S2-02, S2-04, S2-05). No interview logic: Phase 2."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Request

from app.api.consent import accepted_consent
from app.api.deps import get_ctx, is_uuid, session_guard, token_session_id
from app.api.schemas import InterviewCreated, InterviewIn, InterviewOut
from app.content.levels import LEVELS
from app.content.phases import PHASES
from app.content.roles import CUSTOM_ROLE_ID, ROLES
from app.errors import forbidden, not_found, validation_failed
from app.session.service import iso

router = APIRouter(tags=["interviews"])


@router.post("/sessions/{sid}/interviews", status_code=201, response_model=InterviewCreated)
def create_interview(
    body: InterviewIn, request: Request, sid: str = Depends(session_guard)
) -> InterviewCreated:
    accepted_consent(request, sid)
    ctx = get_ctx(request)
    role_label: str
    if body.role_id == CUSTOM_ROLE_ID:
        if not body.custom_role:
            raise validation_failed("Enter the role you want to practise for.", field="custom_role")
        role_label = body.custom_role
    else:
        match = next((r for r in ROLES if r["id"] == body.role_id), None)
        if match is None:
            raise validation_failed("Choose one of the listed roles.", field="role_id")
        if body.custom_role:
            raise validation_failed(
                "Custom role only applies to a custom role.", field="custom_role"
            )
        role_label = match["label"]
    level = next(lv for lv in LEVELS if lv["id"] == body.level)
    config_version = ctx.settings.engine_config_version
    phases = [dict(p) for p in PHASES]
    snapshot = {
        "mode": body.mode,
        "role": {"id": body.role_id, "label": role_label},
        "level": {"id": level["id"], "label": level["label"]},
        "duration_minutes": body.duration_minutes,
        "voice_id": body.voice_id,
        "phases": phases,
        "config_version": config_version,
    }
    iid = str(uuid.uuid4())
    ctx.store.create_interview(
        sid,
        {
            "id": iid,
            "mode": body.mode,
            "role_id": body.role_id,
            "custom_role": body.custom_role,
            "level": body.level,
            "duration_minutes": body.duration_minutes,
            "voice_id": body.voice_id,
            "config_version": config_version,
            "config_snapshot": snapshot,
            "status": "created",
            "created_at": ctx.clock(),
        },
    )
    return InterviewCreated(interview_id=iid, config_version=config_version, phases=phases)


@router.get("/interviews/{iid}", response_model=InterviewOut)
def get_interview(iid: str, request: Request) -> InterviewOut:
    token_sid = token_session_id(request)
    if not is_uuid(iid):
        raise not_found()
    rec = get_ctx(request).store.get_interview(iid)
    if rec is None:
        raise not_found()
    if rec["session_id"] != token_sid:
        raise forbidden()
    return InterviewOut(
        interview_id=rec["id"],
        status=rec["status"],
        config_version=rec["config_version"],
        config_snapshot=rec["config_snapshot"],
        phases=rec["config_snapshot"]["phases"],
        created_at=iso(rec["created_at"]),
    )
