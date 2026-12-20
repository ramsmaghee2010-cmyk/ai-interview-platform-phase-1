"""Provider ports (API Spec section 5). Only fake adapters exist in Phase 1.

There is deliberately NO task that returns a difficulty or a next topic: the deterministic
engine decides those (Phase 2). The LLM never does.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Any, Literal, Protocol, runtime_checkable

LlmTask = Literal["jd_summary", "draft_question", "score_answer", "report_wording"]
LLM_TASKS: tuple[str, ...] = ("jd_summary", "draft_question", "score_answer", "report_wording")


@dataclass(frozen=True)
class SttEvent:
    kind: Literal["partial", "final"]
    text: str
    confidence: float


@runtime_checkable
class SttPort(Protocol):
    provider_name: str
    is_fake: bool

    def stream(self, audio_frames: AsyncIterator[bytes]) -> AsyncIterator[SttEvent]: ...


@runtime_checkable
class TtsPort(Protocol):
    provider_name: str
    is_fake: bool

    def synthesize(self, text: str, voice_id: str) -> AsyncIterator[bytes]: ...


@runtime_checkable
class LlmPort(Protocol):
    provider_name: str
    is_fake: bool

    async def structured(
        self, task: LlmTask, schema: dict[str, Any], input: dict[str, Any]
    ) -> dict[str, Any]: ...


@dataclass(frozen=True)
class Providers:
    stt: SttPort
    tts: TtsPort
    llm: LlmPort

    @property
    def all_fake(self) -> bool:
        return self.stt.is_fake and self.tts.is_fake and self.llm.is_fake
