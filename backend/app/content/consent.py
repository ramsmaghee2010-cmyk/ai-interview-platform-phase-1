"""Consent notice copy. DRAFT for owner approval. Retention period is NOT DECIDED (NFR-05).

Use only the facts listed in the Phase 1 brief. Never invent a retention period.
"""

from __future__ import annotations

from typing import Any

NOTICE_VERSION = "draft-0.1"
NOTICE_STATUS = "DRAFT_FOR_OWNER_APPROVAL"

AI_DISCLOSURE = (
    "You are talking to an AI interviewer built for practice. It is not used for hiring decisions."
)


def consent_notice() -> dict[str, Any]:
    return {
        "notice_version": NOTICE_VERSION,
        "status": NOTICE_STATUS,
        "title": "Before you start",
        "ai_disclosure": AI_DISCLOSURE,
        "sections": [
            {
                "id": "ai",
                "heading": "An AI interviewer, for practice",
                "body": AI_DISCLOSURE,
            },
            {
                "id": "voice",
                "heading": "Your voice",
                "body": (
                    "Your voice is processed live to produce a transcript. "
                    "The platform does not store your audio by default. "
                    "Live processing is temporary."
                ),
            },
            {
                "id": "provider",
                "heading": "Speech services",
                "body": (
                    "What a speech service keeps or deletes on its side is not verified, "
                    "and provider-side deletion is not guaranteed."
                ),
            },
            {
                "id": "kept",
                "heading": "What is kept",
                "body": (
                    "Transcripts, job description text and scores are kept for the interview "
                    "and report. You can delete them with “Delete my data”."
                ),
            },
        ],
        "retention": {
            "status": "UNSET",
            "text": "Not yet decided",
            "note": "The retention period is an open owner decision. This notice is a draft.",
        },
    }
