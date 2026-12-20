"""SQLAlchemy models: Phase 1 subset of Database Design v1.1.

DATA MINIMISATION (S7-09): there is no audio table, column or file path anywhere.
`sessions.expires_at` stays nullable (retention is OPEN, NFR-05).
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any

import sqlalchemy as sa
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


def _uuid() -> sa.Uuid[str]:
    return sa.Uuid(as_uuid=False)


class SessionRow(Base):
    __tablename__ = "sessions"
    id: Mapped[str] = mapped_column(_uuid(), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), nullable=True)
    # Booleans only (permission_granted, input_level_detected, speaker_test_played, passed).
    audio_check: Mapped[dict[str, Any] | None] = mapped_column(sa.JSON, nullable=True)


class CandidateProfileRow(Base):
    __tablename__ = "candidate_profiles"
    session_id: Mapped[str] = mapped_column(
        _uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), primary_key=True
    )
    name: Mapped[str] = mapped_column(sa.String(80))
    candidate_type: Mapped[str] = mapped_column(sa.String(16))
    years_experience: Mapped[Decimal] = mapped_column(sa.Numeric(4, 1))
    target_roles: Mapped[list[str]] = mapped_column(sa.JSON)
    key_skills: Mapped[list[str]] = mapped_column(sa.JSON)
    selected_level: Mapped[str | None] = mapped_column(sa.String(16), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True))


class ConsentRow(Base):
    __tablename__ = "consents"
    session_id: Mapped[str] = mapped_column(
        _uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), primary_key=True
    )
    accepted: Mapped[bool] = mapped_column(sa.Boolean)
    notice_version: Mapped[str] = mapped_column(sa.String(32))
    decided_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True))


class InterviewRow(Base):
    __tablename__ = "interviews"
    id: Mapped[str] = mapped_column(_uuid(), primary_key=True)
    session_id: Mapped[str] = mapped_column(
        _uuid(), sa.ForeignKey("sessions.id", ondelete="CASCADE"), index=True
    )
    mode: Mapped[str] = mapped_column(sa.String(16))
    role_id: Mapped[str] = mapped_column(sa.String(40))
    custom_role: Mapped[str | None] = mapped_column(sa.String(80), nullable=True)
    level: Mapped[str] = mapped_column(sa.String(16))
    duration_minutes: Mapped[int] = mapped_column(sa.Integer)
    voice_id: Mapped[str | None] = mapped_column(sa.String(64), nullable=True)
    config_version: Mapped[str] = mapped_column(sa.String(32))
    config_snapshot: Mapped[dict[str, Any]] = mapped_column(sa.JSON)
    status: Mapped[str] = mapped_column(sa.String(16))
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True))


class RoleCatalogRow(Base):
    __tablename__ = "role_catalog"
    id: Mapped[str] = mapped_column(sa.String(40), primary_key=True)
    label: Mapped[str] = mapped_column(sa.String(80))
    description: Mapped[str] = mapped_column(sa.String(200))
    sort_order: Mapped[int] = mapped_column(sa.Integer)


class ConfigVersionRow(Base):
    __tablename__ = "config_versions"
    version: Mapped[str] = mapped_column(sa.String(32), primary_key=True)
    status: Mapped[str] = mapped_column(sa.String(16))
    notes: Mapped[str] = mapped_column(sa.String(200))
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True))


class DeletionLogRow(Base):
    """Counts only. No candidate content and no session identifier."""

    __tablename__ = "deletion_log"
    id: Mapped[str] = mapped_column(_uuid(), primary_key=True)
    deleted_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True))
    counts: Mapped[dict[str, int]] = mapped_column(sa.JSON)


def schema_summary() -> dict[str, list[str]]:
    return {t.name: [c.name for c in t.columns] for t in Base.metadata.sorted_tables}
