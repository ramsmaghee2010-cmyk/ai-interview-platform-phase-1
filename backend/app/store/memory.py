"""In-memory store: default and the only runtime-verified store in Phase 1. Lock-protected."""

from __future__ import annotations

import copy
import threading
import uuid
from datetime import datetime

from app.content.roles import ROLES
from app.store.base import Record, Store

CONFIG_VERSION_SEED = {
    "version": "draft-0",
    "status": "draft",
    # DD-16: no numeric scoring values (DR-04, DR-08 are UNAPPROVED)
    "notes": "Draft config. Holds no numeric scoring values.",
}


class MemoryStore(Store):
    name = "memory"

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._sessions: dict[str, Record] = {}
        self._profiles: dict[str, Record] = {}
        self._consents: dict[str, Record] = {}
        self._interviews: dict[str, Record] = {}
        self._roles: list[Record] = []
        self._config_versions: dict[str, Record] = {}
        self._deletion_log: list[Record] = []

    def create_session(self, sid: str, created_at: datetime) -> Record:
        with self._lock:
            rec: Record = {
                "id": sid,
                "created_at": created_at,
                "expires_at": None,
                "audio_check": None,
            }
            self._sessions[sid] = rec
            return copy.deepcopy(rec)

    def get_session(self, sid: str) -> Record | None:
        with self._lock:
            rec = self._sessions.get(sid)
            return copy.deepcopy(rec) if rec else None

    def _require(self, sid: str) -> None:
        if sid not in self._sessions:
            raise KeyError(sid)

    def save_profile(self, sid: str, profile: Record, now: datetime) -> Record:
        with self._lock:
            self._require(sid)
            rec = {**copy.deepcopy(profile), "session_id": sid, "updated_at": now}
            self._profiles[sid] = rec
            return copy.deepcopy(rec)

    def get_profile(self, sid: str) -> Record | None:
        with self._lock:
            rec = self._profiles.get(sid)
            return copy.deepcopy(rec) if rec else None

    def save_consent(self, sid: str, accepted: bool, notice_version: str, now: datetime) -> Record:
        with self._lock:
            self._require(sid)
            rec: Record = {
                "session_id": sid,
                "accepted": accepted,
                "notice_version": notice_version,
                "decided_at": now,
            }
            self._consents[sid] = rec
            return copy.deepcopy(rec)

    def get_consent(self, sid: str) -> Record | None:
        with self._lock:
            rec = self._consents.get(sid)
            return copy.deepcopy(rec) if rec else None

    def save_audio_check(self, sid: str, result: Record) -> Record:
        with self._lock:
            self._require(sid)
            self._sessions[sid]["audio_check"] = copy.deepcopy(result)
            return copy.deepcopy(result)

    def create_interview(self, sid: str, interview: Record) -> Record:
        with self._lock:
            self._require(sid)
            rec = {**copy.deepcopy(interview), "session_id": sid}
            self._interviews[rec["id"]] = rec
            return copy.deepcopy(rec)

    def get_interview(self, iid: str) -> Record | None:
        with self._lock:
            rec = self._interviews.get(iid)
            return copy.deepcopy(rec) if rec else None

    def list_interview_ids(self, sid: str) -> list[str]:
        with self._lock:
            items = [r for r in self._interviews.values() if r["session_id"] == sid]
            items.sort(key=lambda r: r["created_at"])
            return [r["id"] for r in items]

    def seed_reference_data(self, now: datetime) -> None:
        with self._lock:
            self._roles = [
                {
                    "id": r["id"],
                    "label": r["label"],
                    "description": r["description"],
                    "sort_order": i,
                }
                for i, r in enumerate(ROLES)
            ]
            self._config_versions = {
                "draft-0": {**CONFIG_VERSION_SEED, "created_at": now},
            }

    def list_roles(self) -> list[Record]:
        with self._lock:
            return copy.deepcopy(sorted(self._roles, key=lambda r: r["sort_order"]))

    def get_config_version(self, version: str) -> Record | None:
        with self._lock:
            rec = self._config_versions.get(version)
            return copy.deepcopy(rec) if rec else None

    def delete_session_data(self, sid: str, now: datetime) -> dict[str, int] | None:
        with self._lock:
            if sid not in self._sessions:
                return None
            iids = [i for i, r in self._interviews.items() if r["session_id"] == sid]
            counts = {
                "sessions": 1,
                "candidate_profiles": 1 if self._profiles.pop(sid, None) else 0,
                "consents": 1 if self._consents.pop(sid, None) else 0,
                "interviews": len(iids),
            }
            for iid in iids:
                del self._interviews[iid]
            del self._sessions[sid]
            self._deletion_log.append(
                {"id": str(uuid.uuid4()), "deleted_at": now, "counts": counts}
            )
            return counts

    def deletion_log(self) -> list[Record]:
        with self._lock:
            return copy.deepcopy(self._deletion_log)
