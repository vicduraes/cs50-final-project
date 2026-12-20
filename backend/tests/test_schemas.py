"""Unit tests for the Pydantic schemas: no database, no HTTP (fast, and they pin the contract)."""
import datetime as dt
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.models import CultureCategory
from app.schemas import (
    MAX_NOTES_LENGTH,
    MAX_TITLE_LENGTH,
    EntryInput,
    EntryOut,
    StatsOut,
    UserOut,
)

VALID = {"category": "books", "title": "Dune", "date": "2026-11-08", "rating": 5}


def make(**patch):
    return EntryInput(**{**VALID, **patch})


def test_minimal_entry_has_empty_optional_fields_and_typed_values():
    entry = make()
    assert entry.category is CultureCategory.books
    assert entry.date == dt.date(2026, 11, 8)
    assert entry.creator_or_venue is None and entry.notes is None


def test_the_limits_in_the_schema_are_the_documented_ones():
    # the frontend mirrors these two numbers (see src/types/contract.test.ts)
    assert (MAX_TITLE_LENGTH, MAX_NOTES_LENGTH) == (255, 2000)


# ── title ───────────────────────────────────────────────────────────
@pytest.mark.parametrize("length", [1, 255])
def test_title_length_inside_the_limits_is_accepted(length):
    assert len(make(title="x" * length).title) == length


def test_title_one_character_over_the_limit_is_rejected():
    with pytest.raises(ValidationError):
        make(title="x" * 256)


def test_title_is_trimmed_before_the_length_is_checked():
    # 255 real characters plus padding is fine: the padding is not stored
    assert make(title="  " + "x" * 255 + "  ").title == "x" * 255


@pytest.mark.parametrize("title", ["", " ", "\t\n  "])
def test_blank_title_is_rejected(title):
    with pytest.raises(ValidationError):
        make(title=title)


def test_inner_spaces_of_the_title_are_kept():
    assert make(title="  The  Seagull ").title == "The  Seagull"


# ── optional text fields ────────────────────────────────────────────
@pytest.mark.parametrize("field", ["creator_or_venue", "notes"])
@pytest.mark.parametrize("blank", ["", "   ", "\n\t "])
def test_blank_optional_text_becomes_none(field, blank):
    assert getattr(make(**{field: blank}), field) is None


@pytest.mark.parametrize("field", ["creator_or_venue", "notes"])
def test_optional_text_is_trimmed_but_keeps_inner_line_breaks(field):
    assert getattr(make(**{field: "  line 1\nline 2 "}), field) == "line 1\nline 2"


@pytest.mark.parametrize(
    "field,limit", [("creator_or_venue", 255), ("notes", MAX_NOTES_LENGTH)]
)
def test_optional_text_limits(field, limit):
    assert len(getattr(make(**{field: "x" * limit}), field)) == limit
    with pytest.raises(ValidationError):
        make(**{field: "x" * (limit + 1)})


# ── rating ──────────────────────────────────────────────────────────
@pytest.mark.parametrize("rating", [1, 2, 3, 4, 5])
def test_valid_ratings(rating):
    assert make(rating=rating).rating == rating


@pytest.mark.parametrize("rating", [0, 6, -1, 100, 4.5, "abc", None])
def test_invalid_ratings(rating):
    with pytest.raises(ValidationError):
        make(rating=rating)


# ── date ────────────────────────────────────────────────────────────
@pytest.mark.parametrize("date", ["2028-02-29", "2026-12-31", "2026-01-01"])
def test_valid_dates(date):
    assert make(date=date).date == dt.date.fromisoformat(date)


@pytest.mark.parametrize(
    "date", ["2026-02-29", "2026-02-30", "2026-13-01", "2026-00-10", "11/08/2026", "", None]
)
def test_invalid_dates(date):
    with pytest.raises(ValidationError):
        make(date=date)


# ── category ────────────────────────────────────────────────────────
@pytest.mark.parametrize("category", [c.value for c in CultureCategory])
def test_every_category_is_accepted(category):
    assert make(category=category).category.value == category


@pytest.mark.parametrize(
    "category",
    ["movie", "tv", "book", "theater", "cinema", "streaming", "livro", "dance", "Movies", " movies", "", None],
)
def test_old_and_misspelled_categories_are_rejected(category):
    with pytest.raises(ValidationError):
        make(category=category)


def test_category_enum_order_is_the_documented_one():
    # /stats lists by_category in this order and breaks ties with it
    assert [c.value for c in CultureCategory] == [
        "movies", "series", "books", "theaters", "exhibitions", "concerts", "games", "others",
    ]


# ── what the client is NOT allowed to set ───────────────────────────
def test_server_controlled_fields_sent_by_the_client_are_dropped():
    entry = make(user_id="someone-else", id="forced-id", created_at="2000-01-01T00:00:00")
    assert set(entry.model_dump()) == {
        "category", "title", "date", "creator_or_venue", "notes", "rating",
    }


# ── output schemas ──────────────────────────────────────────────────
def test_entry_out_reads_from_an_orm_like_object():
    row = SimpleNamespace(
        id="e1", category=CultureCategory.games, title="Hades", date=dt.date(2026, 11, 8),
        creator_or_venue=None, notes=None, rating=5, created_at=None,
    )
    out = EntryOut.model_validate(row)
    assert out.model_dump(mode="json") == {
        "id": "e1", "category": "games", "title": "Hades", "date": "2026-11-08",
        "creator_or_venue": None, "notes": None, "rating": 5, "created_at": None,
    }


def test_stats_out_allows_the_empty_state():
    out = StatsOut(
        total=0, average_rating=None, this_month=0, streak=0,
        by_category={c.value: 0 for c in CultureCategory}, top_category=None,
    )
    assert out.average_rating is None and out.top_category is None


def test_user_out_avatar_is_optional():
    row = SimpleNamespace(id="u1", email="a@b.c", name="A", avatar_url=None, created_at=None)
    assert UserOut.model_validate(row).avatar_url is None
