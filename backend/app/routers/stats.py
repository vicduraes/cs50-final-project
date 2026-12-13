import calendar as pycalendar
from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import CultureCategory, CultureEntry, User
from app.schemas import StatsOut
from app.streaks import current_streak

router = APIRouter(tags=["stats"])


@router.get("/stats", response_model=StatsOut)
def get_stats(
    today: date | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Summary of the caller's journal.

    `today` is optional: the frontend sends the user's local date (YYYY-MM-DD) so that
    `this_month` and `streak` follow the user's time zone (the server runs in UTC).
    """
    today = today or date.today()
    month_start = today.replace(day=1)
    month_end = today.replace(day=pycalendar.monthrange(today.year, today.month)[1])

    counts = dict(
        db.execute(
            select(CultureEntry.category, func.count())
            .where(CultureEntry.user_id == user.id)
            .group_by(CultureEntry.category)
        ).all()
    )
    by_category = {c.value: counts.get(c, 0) for c in CultureCategory}
    total = sum(by_category.values())

    # Ties go to the first category in declaration order (strict ">" keeps the first)
    top_category, best = None, 0
    for c in CultureCategory:
        if by_category[c.value] > best:
            top_category, best = c, by_category[c.value]

    avg = db.scalar(
        select(func.avg(CultureEntry.rating)).where(CultureEntry.user_id == user.id)
    )
    this_month = db.scalar(
        select(func.count())
        .select_from(CultureEntry)
        .where(
            CultureEntry.user_id == user.id,
            CultureEntry.date >= month_start,
            CultureEntry.date <= month_end,
        )
    )
    days = db.scalars(
        select(CultureEntry.date).where(CultureEntry.user_id == user.id).distinct()
    ).all()

    return StatsOut(
        total=total,
        average_rating=round(float(avg), 2) if avg is not None else None,
        this_month=this_month,
        streak=current_streak(days, today),
        by_category=by_category,
        top_category=top_category,
    )
