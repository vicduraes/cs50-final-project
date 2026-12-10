import calendar as pycalendar
from collections import defaultdict
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import CultureCategory, CultureEntry, User
from app.schemas import EntryInput, EntryOut, EntryPage

router = APIRouter(prefix="/entries", tags=["entries"])

NOT_FOUND = HTTPException(status.HTTP_404_NOT_FOUND, "Entry not found")


def _get_owned(db: Session, user: User, entry_id: str) -> CultureEntry:
    """Fetch an entry ONLY if it belongs to the logged-in user.
    Someone else's entry returns 404 (not 403) so ids cannot be probed."""
    entry = db.scalar(
        select(CultureEntry).where(
            CultureEntry.id == entry_id, CultureEntry.user_id == user.id
        )
    )
    if entry is None:
        raise NOT_FOUND
    return entry


@router.get("", response_model=EntryPage)
def list_entries(
    category: CultureCategory | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    min_rating: int | None = Query(None, ge=1, le=5),
    q: str | None = Query(None, max_length=100),
    sort: Literal["recent", "rating"] = "recent",
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List the caller's entries.

    `q` is a case-insensitive "contains" match on title, creator/venue and notes.
    `sort=recent` orders by date (newest first); `sort=rating` by rating, then date.
    """
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "date_from cannot be after date_to")

    conditions = [CultureEntry.user_id == user.id]
    if category:
        conditions.append(CultureEntry.category == category)
    if date_from:
        conditions.append(CultureEntry.date >= date_from)
    if date_to:
        conditions.append(CultureEntry.date <= date_to)
    if min_rating:
        conditions.append(CultureEntry.rating >= min_rating)
    if q and q.strip():
        needle = q.strip()
        # autoescape: "%" and "_" typed by the user are matched literally
        conditions.append(
            or_(
                CultureEntry.title.icontains(needle, autoescape=True),
                CultureEntry.creator_or_venue.icontains(needle, autoescape=True),
                CultureEntry.notes.icontains(needle, autoescape=True),
            )
        )

    if sort == "rating":
        order = (CultureEntry.rating.desc(), CultureEntry.date.desc())
    else:
        order = (CultureEntry.date.desc(),)
    order += (CultureEntry.created_at.desc(), CultureEntry.id)

    total = db.scalar(select(func.count()).select_from(CultureEntry).where(*conditions))
    items = db.scalars(
        select(CultureEntry)
        .where(*conditions)
        .order_by(*order)
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    return EntryPage(
        items=[EntryOut.model_validate(e) for e in items],
        total=total,
        page=page,
        limit=limit,
    )


# NOTE: /calendar must be declared BEFORE /{entry_id}, otherwise FastAPI would read
# the word "calendar" as an id.
@router.get("/calendar", response_model=dict[str, list[EntryOut]])
def calendar_view(
    month: str = Query(..., pattern=r"^\d{4}-(0[1-9]|1[0-2])$", examples=["2026-11"]),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Entries of one month grouped by day: {"2026-11-10": [ {...}, {...} ], ...}.
    Only days that have entries appear. Inside a day, entries are ordered by
    created_at ascending, so the first one is the one the calendar shows as the icon."""
    year, mon = int(month[:4]), int(month[5:])
    first = date(year, mon, 1)
    last = date(year, mon, pycalendar.monthrange(year, mon)[1])

    rows = db.scalars(
        select(CultureEntry)
        .where(
            CultureEntry.user_id == user.id,
            CultureEntry.date >= first,
            CultureEntry.date <= last,
        )
        .order_by(CultureEntry.date, CultureEntry.created_at, CultureEntry.id)
    ).all()

    grouped: dict[str, list[EntryOut]] = defaultdict(list)
    for e in rows:
        grouped[e.date.isoformat()].append(EntryOut.model_validate(e))
    return grouped


@router.post("", response_model=EntryOut, status_code=status.HTTP_201_CREATED)
def create_entry(
    body: EntryInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = CultureEntry(user_id=user.id, **body.model_dump())
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/{entry_id}", response_model=EntryOut)
def get_entry(
    entry_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_owned(db, user, entry_id)


@router.put("/{entry_id}", response_model=EntryOut)
def update_entry(
    entry_id: str,
    body: EntryInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Replace the whole entry: the body is the same as POST's. Optional fields
    (creator_or_venue, notes) that are left out go back to empty."""
    entry = _get_owned(db, user, entry_id)
    for field, value in body.model_dump().items():
        setattr(entry, field, value)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(
    entry_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Permanent deletion (hard delete)."""
    entry = _get_owned(db, user, entry_id)
    db.delete(entry)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
