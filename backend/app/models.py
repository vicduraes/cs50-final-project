import enum
import uuid
from datetime import date, datetime

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


class CultureCategory(str, enum.Enum):
    """The closed set of categories.

    The same lowercase plural string is used in the database, in the API and in the
    frontend. Declaration order matters: it is the order of `by_category` in /stats
    and the tie-break order for `top_category`.
    """

    movies = "movies"
    series = "series"
    books = "books"
    theaters = "theaters"
    exhibitions = "exhibitions"
    concerts = "concerts"
    games = "games"
    others = "others"


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(255))
    avatar_url: Mapped[str | None] = mapped_column(String(1024))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    entries: Mapped[list["CultureEntry"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )


class CultureEntry(Base):
    __tablename__ = "culture_entries"
    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="ck_entry_rating_range"),
        # Serves the feed, the calendar and the stats (they always filter by user + date)
        Index("ix_entries_user_date", "user_id", "date"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    category: Mapped[CultureCategory] = mapped_column(
        Enum(
            CultureCategory,
            native_enum=False,
            length=20,
            values_callable=lambda e: [m.value for m in e],
        )
    )
    title: Mapped[str] = mapped_column(String(255))
    date: Mapped[date] = mapped_column(Date)
    creator_or_venue: Mapped[str | None] = mapped_column(String(255))
    notes: Mapped[str | None] = mapped_column(Text)
    rating: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="entries")
