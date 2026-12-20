"""Structured JSON logging. Never log bodies, names, skills, tokens, secrets or audio."""

from __future__ import annotations

import json
import logging
import sys
from datetime import UTC, datetime
from typing import Any

REQUEST_LOGGER = "app.request"
_ALLOWED_FIELDS = (
    "request_id",
    "method",
    "path",
    "status",
    "duration_ms",
    "session_id",
)


class _StdoutHandler(logging.Handler):
    """Writes to whatever sys.stdout is at emit time (keeps captured-stdout tests simple)."""

    def emit(self, record: logging.LogRecord) -> None:
        sys.stdout.write(self.format(record) + "\n")
        sys.stdout.flush()


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "ts": datetime.fromtimestamp(record.created, UTC).isoformat().replace("+00:00", "Z"),
            "level": record.levelname,
        }
        for key in _ALLOWED_FIELDS:
            if hasattr(record, key):
                payload[key] = getattr(record, key)
        if not any(k in payload for k in _ALLOWED_FIELDS):
            payload["message"] = record.getMessage()
        return json.dumps(payload, separators=(",", ":"))


def configure_logging(level: str) -> None:
    logger = logging.getLogger("app")
    logger.setLevel(getattr(logging, level, logging.INFO))
    logger.propagate = False
    if not any(isinstance(h, _StdoutHandler) for h in logger.handlers):
        handler = _StdoutHandler()
        handler.setFormatter(JsonFormatter())
        logger.addHandler(handler)


def log_request(
    *,
    request_id: str,
    method: str,
    path: str,
    status: int,
    duration_ms: float,
    session_id: str | None,
) -> None:
    extra: dict[str, Any] = {
        "request_id": request_id,
        "method": method,
        "path": path,
        "status": status,
        "duration_ms": round(duration_ms, 2),
    }
    if session_id:
        extra["session_id"] = session_id
    logging.getLogger(REQUEST_LOGGER).info("request", extra=extra)
