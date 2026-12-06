import datetime as dt
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from app.models import CultureType

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]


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
    expires_in: int  # segundos
    user: UserOut


# ── Entries ─────────────────────────────────────────────────────────
class EntryCreate(BaseModel):
    """Corpo de POST /entries e de PUT /entries/{id} (PUT substitui o registro inteiro)."""

    type: CultureType
    title: Title
    date: dt.date
    venue: str | None = Field(default=None, max_length=255)
    notes: str | None = Field(default=None, max_length=5000)
    rating: int = Field(ge=1, le=5)

    @field_validator("venue", "notes")
    @classmethod
    def blank_to_none(cls, v: str | None) -> str | None:
        # "" ou "   " viram NULL no banco, então o front não precisa tratar os dois casos
        if v is None:
            return None
        return v.strip() or None


class EntryOut(EntryCreate):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: dt.datetime | None = None


class EntryPage(BaseModel):
    items: list[EntryOut]
    total: int
    page: int
    limit: int
    pages: int


# ── Stats ───────────────────────────────────────────────────────────
class StatsOut(BaseModel):
    total_entries: int
    by_type: dict[str, int]  # sempre com os 7 tipos (zero quando não há registros)
    average_rating: float | None  # null quando o usuário não tem registros
    current_streak: int
    longest_streak: int
