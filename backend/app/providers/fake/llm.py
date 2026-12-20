"""DEVELOPMENT FAKE language model. Task-specific outputs arrive with their Phase 2 stories."""

from __future__ import annotations

from typing import Any

from app.providers.ports import LLM_TASKS, LlmTask


class FakeLlm:
    provider_name = "fake"
    is_fake = True

    async def structured(
        self, task: LlmTask, schema: dict[str, Any], input: dict[str, Any]
    ) -> dict[str, Any]:
        if task not in LLM_TASKS:
            raise ValueError(f"unknown LLM task: {task!r}")
        return {"_fake": True, "provider": "fake", "task": task}
