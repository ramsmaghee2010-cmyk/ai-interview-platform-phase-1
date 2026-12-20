"""Sessions, profile, level suggestion, state, deletion (S0-01, S0-02, S7-06)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, Query, Request, Response

from app.api.deps import get_ctx, session_guard
from app.api.schemas import (
    AudioCheckState,
    ConsentState,
    LevelSuggestionOut,
    ProfileIn,
    ProfileOut,
    SessionCreated,
    SessionOut,
)
from app.content.levels import parse_years, suggest_levels
from app.errors import not_found, validation_failed
from app.session.service import iso, profile_out_dict
from app.session.tokens import issue_token

router = APIRouter(tags=["sessions"])


def _profile_model(rec: dict[str, Any] | None) -> ProfileOut | None:
    if rec is None:
        return None
    return ProfileOut(**profile_out_dict(rec))


def _consent_state(rec: dict[str, Any] | None) -> ConsentState:
    if rec is None:
        return ConsentState(
            status="not_asked", notice_version=None, decided_at=None, interview_allowed=False
        )
    return ConsentState(
        status="accepted" if rec["accepted"] else "declined",
        notice_version=rec["notice_version"],
        decided_at=iso(rec["decided_at"]),
        interview_allowed=bool(rec["accepted"]),
    )


def _audio_state(rec: dict[str, Any] | None) -> AudioCheckState | None:
    if not rec:
        return None
    return AudioCheckState(
        permission_granted=rec["permission_granted"],
        input_level_detected=rec["input_level_detected"],
        speaker_test_played=rec["speaker_test_played"],
        passed=rec["passed"],
        checked_at=rec["checked_at"],
    )


@router.post("/sessions", status_code=201, response_model=SessionCreated)
def create_session(request: Request) -> SessionCreated:
    ctx = get_ctx(request)
    now = ctx.clock()
    sid = str(uuid.uuid4())
    ctx.store.create_session(sid, now)
    token, expires_at = issue_token(
        ctx.settings.session_secret, sid, ctx.settings.session_ttl_minutes, now
    )
    request.state.session_id = sid
    return SessionCreated(
        session_id=sid,
        session_token=token,
        expires_at=iso(expires_at),
        consent_required=True,
    )


@router.get("/sessions/{sid}", response_model=SessionOut)
def get_session(request: Request, sid: str = Depends(session_guard)) -> SessionOut:
    store = get_ctx(request).store
    rec = store.get_session(sid)
    if rec is None:
        raise not_found()
    iids = store.list_interview_ids(sid)
    return SessionOut(
        session_id=sid,
        created_at=iso(rec["created_at"]),
        expires_at=iso(rec["expires_at"]) if rec["expires_at"] else None,
        profile=_profile_model(store.get_profile(sid)),
        consent=_consent_state(store.get_consent(sid)),
        audio_check=_audio_state(rec["audio_check"]),
        latest_interview_id=iids[-1] if iids else None,
    )


@router.put("/sessions/{sid}/profile", response_model=ProfileOut)
def put_profile(body: ProfileIn, request: Request, sid: str = Depends(session_guard)) -> ProfileOut:
    ctx = get_ctx(request)
    saved = ctx.store.save_profile(sid, body.model_dump(), ctx.clock())
    return ProfileOut(**profile_out_dict(saved))


@router.get("/sessions/{sid}/level-suggestion", response_model=LevelSuggestionOut)
def level_suggestion(
    sid: str = Depends(session_guard), years: str | None = Query(default=None)
) -> LevelSuggestionOut:
    if years is None:
        raise validation_failed("Enter your years of experience.", field="years")
    try:
        dec = parse_years(years)
    except ValueError as exc:
        raise validation_failed(str(exc), field="years") from exc
    if dec < 0:
        raise validation_failed("Years of experience can't be negative.", field="years")
    s = suggest_levels(dec)
    return LevelSuggestionOut(
        years=float(s.years), bands=s.bands, preselected=s.preselected, must_choose=s.must_choose
    )


@router.delete("/sessions/{sid}/data", status_code=204)
def delete_data(request: Request, sid: str = Depends(session_guard)) -> Response:
    ctx = get_ctx(request)
    counts = ctx.store.delete_session_data(sid, ctx.clock())
    if counts is None:
        raise not_found()
    return Response(status_code=204)


__all__ = ["router", "datetime"]
