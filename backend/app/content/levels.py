"""Levels and the level-suggestion rule.

DR-13 Option 2 is a WORKING READING, organiser-dependent via ORG-14.
Whether to preselect a single eligible band is OPEN (DD-09): we never preselect.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

LEVELS: tuple[dict[str, str], ...] = (
    {"id": "student_intern", "label": "Student / Intern", "range": ""},
    {"id": "fresher", "label": "Fresher", "range": "0–1 years"},
    {"id": "junior", "label": "Junior", "range": "1–3 years"},
    {"id": "mid", "label": "Mid", "range": "3–6 years"},
    {"id": "senior", "label": "Senior", "range": "6+ years"},
)
LEVEL_IDS: tuple[str, ...] = tuple(level["id"] for level in LEVELS)

_NUMBER_RE = re.compile(r"-?\d+(\.\d+)?")
_ONE = Decimal("1")
_THREE = Decimal("3")
_SIX = Decimal("6")


def parse_years(value: object) -> Decimal:
    """Parse years as an exact decimal with at most one decimal place. Raises ValueError."""
    if isinstance(value, bool) or value is None:
        raise ValueError("Enter your years of experience as a number.")
    text = str(value).strip()
    if not _NUMBER_RE.fullmatch(text):  # plain decimal notation only: no exponents, NaN, Infinity
        raise ValueError("Enter your years of experience as a number.")
    try:
        dec = Decimal(text)
    except InvalidOperation as exc:
        raise ValueError("Enter your years of experience as a number.") from exc
    if dec != dec.quantize(Decimal("0.1")):
        raise ValueError("Use at most one decimal place for years of experience.")
    return dec.quantize(Decimal("0.1"))


@dataclass(frozen=True)
class LevelSuggestion:
    years: Decimal
    bands: list[str]
    must_choose: bool
    preselected: str | None = None  # always None: preselection is OPEN (DR-13)


def suggest_levels(years: Decimal) -> LevelSuggestion:
    if years < _ONE:
        bands = ["fresher"]
    elif years == _ONE:
        bands = ["fresher", "junior"]
    elif years < _THREE:
        bands = ["junior"]
    elif years == _THREE:
        bands = ["junior", "mid"]
    elif years < _SIX:
        bands = ["mid"]
    elif years == _SIX:
        bands = ["mid", "senior"]
    else:
        bands = ["senior"]
    return LevelSuggestion(years=years, bands=bands, must_choose=len(bands) == 2)
