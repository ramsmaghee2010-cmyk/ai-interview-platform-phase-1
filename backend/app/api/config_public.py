"""GET /config/public: non-secret config only (S9-02). Shape is DD-05 (not approved)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from app import constants as C
from app.api.deps import get_ctx
from app.content.levels import LEVELS

router = APIRouter(tags=["config"])


@router.get("/config/public")
def public_config(request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    s = ctx.settings
    return {
        "build_label": C.BUILD_LABEL,
        "version": C.APP_VERSION,
        "durations_minutes": list(C.DURATIONS_MINUTES),
        "levels": [dict(level) for level in LEVELS],
        "modes": {"role": True, "jd": False, "company_role": False},
        "provider_mode": "fake" if ctx.providers.all_fake else "mixed",
        "providers": {
            "stt": s.stt_provider,
            "tts": s.tts_provider,
            "llm": s.llm_provider,
        },
        "max_jd_mb": s.max_jd_mb,
        "engine_config_version": s.engine_config_version,
        "audio_check": {"no_input_window_ms": C.AUDIO_NO_INPUT_WINDOW_MS},
        "limits": {
            "name_max": C.NAME_MAX,
            "target_roles_max": C.TARGET_ROLES_MAX,
            "target_role_len_max": C.TARGET_ROLE_LEN_MAX,
            "key_skills_max": C.KEY_SKILLS_MAX,
            "key_skill_len_max": C.KEY_SKILL_LEN_MAX,
            "custom_role_max": C.CUSTOM_ROLE_MAX,
            "years_min": float(C.YEARS_MIN),
            "years_max": float(C.YEARS_MAX),
        },
    }
