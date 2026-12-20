"""Consent notice, consent decision, audio check (S0-04, S0-03)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request

from app.api.deps import get_ctx, session_guard
from app.api.schemas import AudioCheckIn, AudioCheckResult, ConsentIn, ConsentResult
from app.content.consent import NOTICE_VERSION, consent_notice
from app.errors import consent_required, validation_failed
from app.session.service import iso

router = APIRouter(tags=["consent"])


@router.get("/consent-notice")
def get_consent_notice() -> dict[str, Any]:
    return consent_notice()


@router.post("/sessions/{sid}/consent", response_model=ConsentResult)
def post_consent(
    body: ConsentIn, request: Request, sid: str = Depends(session_guard)
) -> ConsentResult:
    if body.notice_version != NOTICE_VERSION:
        raise validation_failed(
            "The notice has changed. Please reload and review it again.", field="notice_version"
        )
    ctx = get_ctx(request)
    rec = ctx.store.save_consent(sid, body.accepted, body.notice_version, ctx.clock())
    return ConsentResult(
        accepted=rec["accepted"],
        interview_allowed=rec["accepted"],
        notice_version=rec["notice_version"],
        decided_at=iso(rec["decided_at"]),
    )


def accepted_consent(request: Request, sid: str) -> None:
    rec = get_ctx(request).store.get_consent(sid)
    if rec is None or not rec["accepted"]:
        raise consent_required()


@router.post("/sessions/{sid}/audio-check", response_model=AudioCheckResult)
def post_audio_check(
    body: AudioCheckIn, request: Request, sid: str = Depends(session_guard)
) -> AudioCheckResult:
    accepted_consent(request, sid)
    ctx = get_ctx(request)
    checked_at = iso(ctx.clock())
    passed = body.permission_granted and body.input_level_detected and body.speaker_test_played
    ctx.store.save_audio_check(
        sid, {**body.model_dump(), "passed": passed, "checked_at": checked_at}
    )
    return AudioCheckResult(passed=passed, checked_at=checked_at)
