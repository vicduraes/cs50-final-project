import datetime as dt
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from app.models import CultureCategory

MAX_TITLE_LENGTH = 255
MAX_NOTES_LENGTH = 2000

Title = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_TITLE_LENGTH)
]


# ── Auth ────────────────────────────────────────────────────────────
class GoogleCallbackRequest(BaseModel):
    id_token: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    name: str
    avatar_url: str | None = None
    created_at: dt.datetime | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds
    user: UserOut


# ── Entries ─────────────────────────────────────────────────────────
class EntryInput(BaseModel):
    """Body of POST /entries and PUT /entries/{id} (PUT replaces the whole entry)."""

    category: CultureCategory
    title: Title
    date: dt.date
    creator_or_venue: str | None = Field(default=None, max_length=255)
    notes: str | None = Field(default=None, max_length=MAX_NOTES_LENGTH)
    rating: int = Field(ge=1, le=5)

    @field_validator("creator_or_venue", "notes")
    @classmethod
    def blank_to_none(cls, v: str | None) -> str | None:
        # "" or "   " are stored as NULL, so the frontend never has to handle both
        if v is None:
            return None
        return v.strip() or None


class EntryOut(EntryInput):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: dt.datetime | None = None


class EntryPage(BaseModel):
    items: list[EntryOut]
    total: int
    page: int
    limit: int


# ── Stats ───────────────────────────────────────────────────────────
class StatsOut(BaseModel):
    total: int
    average_rating: float | None  # null when the user has no entries
    this_month: int
    streak: int
    by_category: dict[str, int]  # always has every category (0 when empty)
    top_category: CultureCategory | None  # null when the user has no entries
