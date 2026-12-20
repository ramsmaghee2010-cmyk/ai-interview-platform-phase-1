"""Request and response models. Shapes not defined in API v1.2 are DD-05 (not approved)."""

from __future__ import annotations

import unicodedata
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, field_validator

from app import constants as C
from app.content.levels import LEVEL_IDS, parse_years


def _clean(value: str, label: str, max_len: int) -> str:
    text = value.strip()
    if not text:
        raise ValueError(f"{label} can't be empty.")
    if len(text) > max_len:
        raise ValueError(f"{label} must be {max_len} characters or fewer.")
    if any(unicodedata.category(ch).startswith("C") for ch in text):
        raise ValueError(f"{label} contains characters we can't accept.")
    return text


def _clean_list(items: list[str], label: str, max_items: int, max_len: int) -> list[str]:
    if not items:
        raise ValueError(f"Add at least one {label}.")
    out: list[str] = []
    seen: set[str] = set()
    for item in items:
        text = _clean(item, label.capitalize(), max_len)
        if text.casefold() not in seen:
            seen.add(text.casefold())
            out.append(text)
    if len(out) > max_items:
        raise ValueError(f"Add at most {max_items} {label}s.")
    return out


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ProfileIn(Strict):
    name: str
    candidate_type: Literal["student", "fresher", "experienced"]
    years_experience: Any
    target_roles: list[str]
    key_skills: list[str]
    selected_level: Literal["student_intern", "fresher", "junior", "mid", "senior"] | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return _clean(v, "Name", C.NAME_MAX)

    @field_validator("years_experience", mode="before")
    @classmethod
    def _years(cls, v: Any) -> Any:
        dec = parse_years(v)
        if dec < C.YEARS_MIN or dec > C.YEARS_MAX:
            raise ValueError(
                f"Years of experience must be between {C.YEARS_MIN} and {C.YEARS_MAX}."
            )
        return dec

    @field_validator("target_roles")
    @classmethod
    def _roles(cls, v: list[str]) -> list[str]:
        return _clean_list(v, "target role", C.TARGET_ROLES_MAX, C.TARGET_ROLE_LEN_MAX)

    @field_validator("key_skills")
    @classmethod
    def _skills(cls, v: list[str]) -> list[str]:
        return _clean_list(v, "skill", C.KEY_SKILLS_MAX, C.KEY_SKILL_LEN_MAX)


class ConsentIn(Strict):
    accepted: bool
    notice_version: str


class AudioCheckIn(Strict):
    permission_granted: bool
    input_level_detected: bool
    speaker_test_played: bool


class InterviewIn(Strict):
    mode: str
    role_id: str
    custom_role: str | None = None
    level: Literal["student_intern", "fresher", "junior", "mid", "senior"]
    duration_minutes: Literal[15, 30, 45]
    voice_id: str | None = None  # DD-07: optional, no voices exist in Phase 1

    @field_validator("mode")
    @classmethod
    def _mode(cls, v: str) -> str:
        if v != "role":
            raise ValueError("That interview type is not available in this build.")
        return v

    @field_validator("custom_role")
    @classmethod
    def _custom(cls, v: str | None) -> str | None:
        return None if v is None else _clean(v, "Custom role", C.CUSTOM_ROLE_MAX)

    @field_validator("voice_id")
    @classmethod
    def _voice(cls, v: str | None) -> str | None:
        return None if v is None else _clean(v, "Voice", C.VOICE_ID_MAX)


# ---- responses
class ErrorBody(BaseModel):
    code: str
    message: str
    recoverable: bool
    retry_after_s: int | None
    field: str | None


class ErrorEnvelope(BaseModel):
    error: ErrorBody


class HealthOut(BaseModel):
    status: str
    version: str
    providers_are_fake: bool
    store: str


class SessionCreated(BaseModel):
    session_id: str
    session_token: str
    expires_at: str
    consent_required: bool


class ProfileOut(BaseModel):
    name: str
    candidate_type: str
    years_experience: float
    target_roles: list[str]
    key_skills: list[str]
    selected_level: str | None
    updated_at: str


class ConsentState(BaseModel):
    status: Literal["not_asked", "accepted", "declined"]
    notice_version: str | None
    decided_at: str | None
    interview_allowed: bool


class AudioCheckState(BaseModel):
    permission_granted: bool
    input_level_detected: bool
    speaker_test_played: bool
    passed: bool
    checked_at: str


class SessionOut(BaseModel):
    session_id: str
    created_at: str
    expires_at: str | None
    profile: ProfileOut | None
    consent: ConsentState
    audio_check: AudioCheckState | None
    latest_interview_id: str | None


class LevelSuggestionOut(BaseModel):
    years: float
    bands: list[str]
    preselected: str | None
    must_choose: bool


class ConsentResult(BaseModel):
    accepted: bool
    interview_allowed: bool
    notice_version: str
    decided_at: str


class AudioCheckResult(BaseModel):
    passed: bool
    checked_at: str


class InterviewCreated(BaseModel):
    interview_id: str
    config_version: str
    phases: list[dict[str, Any]]


class InterviewOut(BaseModel):
    interview_id: str
    status: str
    config_version: str
    config_snapshot: dict[str, Any]
    phases: list[dict[str, Any]]
    created_at: str


__all__ = [n for n in dir() if not n.startswith("_")] + ["LEVEL_IDS"]
