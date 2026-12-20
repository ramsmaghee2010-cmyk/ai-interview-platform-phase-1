"""Five-phase interview structure (ROL-04) as a shared constant.

UNVERIFIED PLACEHOLDER NAMES: the PRD/Epics text was not available when this was built.
Replace with the official phase names. State machine and per-phase status are Phase 2.
"""

from __future__ import annotations

PHASES: tuple[dict[str, object], ...] = (
    {"id": "intro", "order": 1, "label": "Introduction"},
    {"id": "background", "order": 2, "label": "Background"},
    {"id": "core", "order": 3, "label": "Core questions"},
    {"id": "deep_dive", "order": 4, "label": "Deep dive"},
    {"id": "closing", "order": 5, "label": "Closing"},
)
