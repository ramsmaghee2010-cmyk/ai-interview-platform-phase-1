"""SQLAlchemy-backed store for PostgreSQL.

DD-13: UNVERIFIED against a real PostgreSQL unless a real DATABASE_URL was actually used.
`SqlAlchemyStore` takes any engine so the contract suite can also exercise the SQL code path
against an in-process, in-memory SQLite engine (test only; that is NOT a PostgreSQL claim).
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

import sqlalchemy as sa
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.content.roles import ROLES
from app.store.base import Record, Store
from app.store.memory import CONFIG_VERSION_SEED
from app.store.models import (
    Base,
    CandidateProfileRow,
    ConfigVersionRow,
    ConsentRow,
    DeletionLogRow,
    InterviewRow,
    RoleCatalogRow,
    SessionRow,
)


def _utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


class SqlAlchemyStore(Store):
    name = "sqlalchemy"

    def __init__(self, engine: Engine, create_tables: bool = False) -> None:
        self._engine = engine
        self._factory = sessionmaker(engine, expire_on_commit=False)
        if create_tables:  # tests only; production uses Alembic migrations
            Base.metadata.create_all(engine)

    # --- helpers
    def _session_dict(self, row: SessionRow) -> Record:
        return {
            "id": row.id,
            "created_at": _utc(row.created_at),
            "expires_at": _utc(row.expires_at),
            "audio_check": row.audio_check,
        }

    def _require(self, db: Session, sid: str) -> SessionRow:
        row = db.get(SessionRow, sid)
        if row is None:
            raise KeyError(sid)
        return row

    # --- sessions
    def create_session(self, sid: str, created_at: datetime) -> Record:
        with self._factory.begin() as db:
            row = SessionRow(id=sid, created_at=created_at, expires_at=None, audio_check=None)
            db.add(row)
            db.flush()
            return self._session_dict(row)

    def get_session(self, sid: str) -> Record | None:
        with self._factory() as db:
            row = db.get(SessionRow, sid)
            return self._session_dict(row) if row else None

    # --- profile
    @staticmethod
    def _profile_dict(row: CandidateProfileRow) -> Record:
        return {
            "session_id": row.session_id,
            "name": row.name,
            "candidate_type": row.candidate_type,
            "years_experience": row.years_experience,
            "target_roles": list(row.target_roles),
            "key_skills": list(row.key_skills),
            "selected_level": row.selected_level,
            "updated_at": _utc(row.updated_at),
        }

    def save_profile(self, sid: str, profile: Record, now: datetime) -> Record:
        with self._factory.begin() as db:
            self._require(db, sid)
            row = db.get(CandidateProfileRow, sid)
            if row is None:
                row = CandidateProfileRow(session_id=sid)
                db.add(row)
            row.name = profile["name"]
            row.candidate_type = profile["candidate_type"]
            row.years_experience = profile["years_experience"]
            row.target_roles = list(profile["target_roles"])
            row.key_skills = list(profile["key_skills"])
            row.selected_level = profile.get("selected_level")
            row.updated_at = now
            db.flush()
            return self._profile_dict(row)

    def get_profile(self, sid: str) -> Record | None:
        with self._factory() as db:
            row = db.get(CandidateProfileRow, sid)
            return self._profile_dict(row) if row else None

    # --- consent
    @staticmethod
    def _consent_dict(row: ConsentRow) -> Record:
        return {
            "session_id": row.session_id,
            "accepted": row.accepted,
            "notice_version": row.notice_version,
            "decided_at": _utc(row.decided_at),
        }

    def save_consent(self, sid: str, accepted: bool, notice_version: str, now: datetime) -> Record:
        with self._factory.begin() as db:
            self._require(db, sid)
            row = db.get(ConsentRow, sid)
            if row is None:
                row = ConsentRow(session_id=sid)
                db.add(row)
            row.accepted = accepted
            row.notice_version = notice_version
            row.decided_at = now
            db.flush()
            return self._consent_dict(row)

    def get_consent(self, sid: str) -> Record | None:
        with self._factory() as db:
            row = db.get(ConsentRow, sid)
            return self._consent_dict(row) if row else None

    # --- audio check
    def save_audio_check(self, sid: str, result: Record) -> Record:
        with self._factory.begin() as db:
            row = self._require(db, sid)
            row.audio_check = dict(result)
            return dict(result)

    # --- interviews
    @staticmethod
    def _interview_dict(row: InterviewRow) -> Record:
        return {
            "id": row.id,
            "session_id": row.session_id,
            "mode": row.mode,
            "role_id": row.role_id,
            "custom_role": row.custom_role,
            "level": row.level,
            "duration_minutes": row.duration_minutes,
            "voice_id": row.voice_id,
            "config_version": row.config_version,
            "config_snapshot": row.config_snapshot,
            "status": row.status,
            "created_at": _utc(row.created_at),
        }

    def create_interview(self, sid: str, interview: Record) -> Record:
        with self._factory.begin() as db:
            self._require(db, sid)
            row = InterviewRow(
                id=interview["id"],
                session_id=sid,
                mode=interview["mode"],
                role_id=interview["role_id"],
                custom_role=interview.get("custom_role"),
                level=interview["level"],
                duration_minutes=interview["duration_minutes"],
                voice_id=interview.get("voice_id"),
                config_version=interview["config_version"],
                config_snapshot=interview["config_snapshot"],
                status=interview["status"],
                created_at=interview["created_at"],
            )
            db.add(row)
            db.flush()
            return self._interview_dict(row)

    def get_interview(self, iid: str) -> Record | None:
        with self._factory() as db:
            row = db.get(InterviewRow, iid)
            return self._interview_dict(row) if row else None

    def list_interview_ids(self, sid: str) -> list[str]:
        with self._factory() as db:
            stmt = (
                sa.select(InterviewRow.id)
                .where(InterviewRow.session_id == sid)
                .order_by(InterviewRow.created_at)
            )
            return [str(i) for i in db.scalars(stmt)]

    # --- reference data
    def seed_reference_data(self, now: datetime) -> None:
        with self._factory.begin() as db:
            for i, r in enumerate(ROLES):
                existing = db.get(RoleCatalogRow, r["id"])
                if existing is None:
                    db.add(
                        RoleCatalogRow(
                            id=r["id"], label=r["label"], description=r["description"], sort_order=i
                        )
                    )
            if db.get(ConfigVersionRow, "draft-0") is None:
                db.add(
                    ConfigVersionRow(
                        version=CONFIG_VERSION_SEED["version"],
                        status=CONFIG_VERSION_SEED["status"],
                        notes=CONFIG_VERSION_SEED["notes"],
                        created_at=now,
                    )
                )

    def list_roles(self) -> list[Record]:
        with self._factory() as db:
            rows = db.scalars(sa.select(RoleCatalogRow).order_by(RoleCatalogRow.sort_order))
            return [
                {
                    "id": r.id,
                    "label": r.label,
                    "description": r.description,
                    "sort_order": r.sort_order,
                }
                for r in rows
            ]

    def get_config_version(self, version: str) -> Record | None:
        with self._factory() as db:
            row = db.get(ConfigVersionRow, version)
            if row is None:
                return None
            return {
                "version": row.version,
                "status": row.status,
                "notes": row.notes,
                "created_at": _utc(row.created_at),
            }

    # --- deletion
    def delete_session_data(self, sid: str, now: datetime) -> dict[str, int] | None:
        with self._factory.begin() as db:
            row = db.get(SessionRow, sid)
            if row is None:
                return None
            counts = {
                "sessions": 1,
                "candidate_profiles": self._count(db, CandidateProfileRow, sid, "session_id"),
                "consents": self._count(db, ConsentRow, sid, "session_id"),
                "interviews": self._count(db, InterviewRow, sid, "session_id"),
            }
            # Explicit child deletes so this also holds where FK cascade is not enforced.
            for model in (InterviewRow, ConsentRow, CandidateProfileRow):
                db.execute(sa.delete(model).where(model.session_id == sid))
            db.execute(sa.delete(SessionRow).where(SessionRow.id == sid))
            db.add(DeletionLogRow(id=str(uuid.uuid4()), deleted_at=now, counts=counts))
            return counts

    @staticmethod
    def _count(db: Session, model: Any, sid: str, column: str) -> int:
        stmt = sa.select(sa.func.count()).select_from(model).where(getattr(model, column) == sid)
        return int(db.scalar(stmt) or 0)

    def deletion_log(self) -> list[Record]:
        with self._factory() as db:
            rows = db.scalars(sa.select(DeletionLogRow).order_by(DeletionLogRow.deleted_at))
            return [
                {"id": r.id, "deleted_at": _utc(r.deleted_at), "counts": dict(r.counts)}
                for r in rows
            ]


class PostgresStore(SqlAlchemyStore):
    """PostgreSQL store. UNVERIFIED unless run with a real DATABASE_URL (DD-13)."""

    name = "postgres"

    def __init__(self, database_url: str) -> None:
        # Requires the optional `postgres` extra (psycopg). Schema comes from Alembic.
        engine = sa.create_engine(database_url, pool_pre_ping=True)
        super().__init__(engine, create_tables=False)
