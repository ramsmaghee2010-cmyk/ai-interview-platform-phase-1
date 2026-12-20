"""DEVELOPMENT FAKE speech-to-text. Deterministic, no network. Not real transcription."""

from __future__ import annotations

from collections.abc import AsyncIterator

from app.providers.ports import SttEvent


class FakeStt:
    provider_name = "fake"
    is_fake = True

    async def stream(self, audio_frames: AsyncIterator[bytes]) -> AsyncIterator[SttEvent]:
        frames = 0
        async for _ in audio_frames:  # frames are counted and discarded; never stored
            frames += 1
            yield SttEvent("partial", f"[fake transcript: {frames} frame(s)]", 0.0)
        yield SttEvent("final", f"[fake transcript: {frames} frame(s)]", 0.0)
