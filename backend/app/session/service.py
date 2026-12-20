"""Small helpers shared by routers (formatting, record shaping)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any


def iso(dt: datetime) -> str:
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z")


def profile_out_dict(rec: dict[str, Any]) -> dict[str, Any]:
    return {
        "name": rec["name"],
        "candidate_type": rec["candidate_type"],
        "years_experience": float(rec["years_experience"]),
        "target_roles": list(rec["target_roles"]),
        "key_skills": list(rec["key_skills"]),
        "selected_level": rec.get("selected_level"),
        "updated_at": iso(rec["updated_at"]),
    }
