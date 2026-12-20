"""Store interface. Memory and PostgreSQL implementations share one contract test suite."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime
from typing import Any

Record = dict[str, Any]


class Store(ABC):
    name: str = "abstract"

    # sessions
    @abstractmethod
    def create_session(self, sid: str, created_at: datetime) -> Record: ...

    @abstractmethod
    def get_session(self, sid: str) -> Record | None:
        """{id, created_at, expires_at, audio_check}"""

    # profile
    @abstractmethod
    def save_profile(self, sid: str, profile: Record, now: datetime) -> Record: ...

    @abstractmethod
    def get_profile(self, sid: str) -> Record | None: ...

    # consent (latest decision wins, DD-18)
    @abstractmethod
    def save_consent(
        self, sid: str, accepted: bool, notice_version: str, now: datetime
    ) -> Record: ...

    @abstractmethod
    def get_consent(self, sid: str) -> Record | None: ...

    # audio check (booleans only)
    @abstractmethod
    def save_audio_check(self, sid: str, result: Record) -> Record: ...

    # interviews
    @abstractmethod
    def create_interview(self, sid: str, interview: Record) -> Record: ...

    @abstractmethod
    def get_interview(self, iid: str) -> Record | None: ...

    @abstractmethod
    def list_interview_ids(self, sid: str) -> list[str]: ...

    # reference data
    @abstractmethod
    def seed_reference_data(self, now: datetime) -> None: ...

    @abstractmethod
    def list_roles(self) -> list[Record]: ...

    @abstractmethod
    def get_config_version(self, version: str) -> Record | None: ...

    # deletion (S7-06)
    @abstractmethod
    def delete_session_data(self, sid: str, now: datetime) -> dict[str, int] | None:
        """Delete everything for the session. Returns counts, or None if no such session."""

    @abstractmethod
    def deletion_log(self) -> list[Record]: ...
