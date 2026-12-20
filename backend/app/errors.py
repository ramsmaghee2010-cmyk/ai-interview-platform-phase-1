"""Error envelope and exception types. Reused for WebSocket `error` messages in Phase 2."""

from __future__ import annotations

from typing import Any


class ApiError(Exception):
    """An error that maps to the documented envelope."""

    def __init__(
        self,
        code: str,
        status: int,
        message: str,
        *,
        recoverable: bool = True,
        retry_after_s: int | None = None,
        field: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.status = status
        self.message = message
        self.recoverable = recoverable
        self.retry_after_s = retry_after_s
        self.field = field

    def envelope(self) -> dict[str, Any]:
        return envelope(self.code, self.message, self.recoverable, self.retry_after_s, self.field)


def envelope(
    code: str,
    message: str,
    recoverable: bool = True,
    retry_after_s: int | None = None,
    field: str | None = None,
) -> dict[str, Any]:
    return {
        "error": {
            "code": code,
            "message": message,
            "recoverable": recoverable,
            "retry_after_s": retry_after_s,
            "field": field,
        }
    }


def validation_failed(message: str, field: str | None = None) -> ApiError:
    return ApiError("VALIDATION_FAILED", 422, message, field=field)


def unauthenticated(message: str = "Please start a session first.") -> ApiError:
    return ApiError("UNAUTHENTICATED", 401, message, recoverable=False)


def forbidden(message: str = "You don't have access to that.") -> ApiError:
    return ApiError("FORBIDDEN", 403, message, recoverable=False)


def not_found(message: str = "We couldn't find that.") -> ApiError:
    return ApiError("NOT_FOUND", 404, message, recoverable=False)


def consent_required(
    message: str = "Please review and accept the notice before continuing.",
) -> ApiError:
    return ApiError("CONSENT_REQUIRED", 409, message, field=None)


def session_expired(
    message: str = "Your session has ended. Please start again.",
) -> ApiError:
    return ApiError("SESSION_EXPIRED", 410, message, recoverable=False)


def internal_error() -> ApiError:
    # ASSUMPTION (UNVERIFIED): API v1.2 text was not available; the prompt lists no 5xx code.
    # Recorded as an issue in docs/phase1/PHASE1-DECISIONS-AND-ISSUES.md.
    return ApiError(
        "INTERNAL_ERROR",
        500,
        "Something went wrong on our side. Please try again.",
        recoverable=True,
        retry_after_s=5,
    )
