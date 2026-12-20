"""S0-02 / FND-02 level-boundary rule (DR-13 Option 2, working reading)."""

from decimal import Decimal

import pytest

from app.content.levels import parse_years, suggest_levels


@pytest.mark.parametrize(
    ("years", "bands", "must_choose"),
    [
        ("0.5", ["fresher"], False),
        ("0", ["fresher"], False),
        ("1", ["fresher", "junior"], True),
        ("1.0", ["fresher", "junior"], True),
        ("1.5", ["junior"], False),
        ("2.9", ["junior"], False),
        ("3", ["junior", "mid"], True),
        ("5.9", ["mid"], False),
        ("6", ["mid", "senior"], True),
        ("6.5", ["senior"], False),
        ("30", ["senior"], False),
    ],
)
def test_bands(years: str, bands: list[str], must_choose: bool) -> None:
    s = suggest_levels(parse_years(years))
    assert s.bands == bands
    assert s.must_choose is must_choose
    assert s.preselected is None  # DR-13 single-band preselection is OPEN


def test_exact_decimal_not_float_tolerance() -> None:
    # 0.1 + 0.2 style float error must not move a boundary: parse is exact decimal
    assert parse_years("1.0") == Decimal("1.0")
    assert suggest_levels(parse_years(0.9)).bands == ["fresher"]
    assert suggest_levels(parse_years(1.1)).bands == ["junior"]


@pytest.mark.parametrize("bad", ["abc", "", "1.25", None, True, "NaN", "Infinity", "1e1"])
def test_invalid_years(bad: object) -> None:
    with pytest.raises(ValueError):
        parse_years(bad)
