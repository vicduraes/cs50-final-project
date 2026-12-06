from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import CultureEntry, CultureType, User
from app.schemas import StatsOut
from app.streaks import compute_streaks

router = APIRouter(tags=["stats"])


@router.get("/stats", response_model=StatsOut)
def get_stats(
    today: date | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Resumo do usuário: total, contagem por tipo, nota média e sequências de dias.

    `today` é opcional: o front pode mandar a data local do usuário (YYYY-MM-DD) para
    a sequência não ser afetada pelo fuso horário do servidor (que roda em UTC).
    """
    today = today or date.today()

    counts = dict(
        db.execute(
            select(CultureEntry.type, func.count())
            .where(CultureEntry.user_id == user.id)
            .group_by(CultureEntry.type)
        ).all()
    )
    by_type = {t.value: counts.get(t, 0) for t in CultureType}

    avg = db.scalar(
        select(func.avg(CultureEntry.rating)).where(CultureEntry.user_id == user.id)
    )

    days = db.scalars(
        select(CultureEntry.date).where(CultureEntry.user_id == user.id).distinct()
    ).all()
    current, longest = compute_streaks(days, today)

    return StatsOut(
        total_entries=sum(by_type.values()),
        by_type=by_type,
        average_rating=round(float(avg), 2) if avg is not None else None,
        current_streak=current,
        longest_streak=longest,
    )
