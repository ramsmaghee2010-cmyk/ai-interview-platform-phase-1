"""DEVELOPMENT FAKE text-to-speech. Yields placeholder bytes, NOT audio. Cancellable."""

from __future__ import annotations

import hashlib
from collections.abc import AsyncIterator


class FakeTts:
    provider_name = "fake"
    is_fake = True

    async def synthesize(self, text: str, voice_id: str) -> AsyncIterator[bytes]:
        digest = hashlib.sha256(f"{voice_id}|{text}".encode()).digest()
        for i in range(0, len(digest), 8):
            yield b"FAKE-TTS:" + digest[i : i + 8]  # placeholder bytes, not audio
