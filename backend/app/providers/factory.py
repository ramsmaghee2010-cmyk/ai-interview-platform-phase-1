"""Env-selected provider factory. Phase 1 accepts only 'fake'. No keys are read."""

from __future__ import annotations

from app.config import ConfigError, Settings
from app.providers.fake import FakeLlm, FakeStt, FakeTts
from app.providers.ports import LlmPort, Providers, SttPort, TtsPort

_STT: dict[str, type[SttPort]] = {"fake": FakeStt}
_TTS: dict[str, type[TtsPort]] = {"fake": FakeTts}
_LLM: dict[str, type[LlmPort]] = {"fake": FakeLlm}


def _pick(registry: dict[str, type], kind: str, var: str, name: str):  # type: ignore[no-untyped-def]
    cls = registry.get(name)
    if cls is None:
        raise ConfigError(
            f"{var}: no adapter for provider '{name}' exists in this build "
            f"({kind} accepts only: {', '.join(sorted(registry))})."
        )
    return cls()


def build_providers(settings: Settings) -> Providers:
    return Providers(
        stt=_pick(_STT, "STT", "STT_PROVIDER", settings.stt_provider),
        tts=_pick(_TTS, "TTS", "TTS_PROVIDER", settings.tts_provider),
        llm=_pick(_LLM, "LLM", "LLM_PROVIDER", settings.llm_provider),
    )
