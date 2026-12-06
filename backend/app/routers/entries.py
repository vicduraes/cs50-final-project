import calendar as pycalendar
import math
from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import CultureEntry, CultureType, User
from app.schemas import EntryCreate, EntryOut, EntryPage

router = APIRouter(prefix="/entries", tags=["entries"])

NOT_FOUND = HTTPException(status.HTTP_404_NOT_FOUND, "Registro não encontrado")


def _get_owned(db: Session, user: User, entry_id: str) -> CultureEntry:
    """Busca um registro SOMENTE se for do usuário logado.
    Registro de outra pessoa devolve 404 (e não 403) para não revelar que o id existe."""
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
    entry_type: CultureType | None = Query(None, alias="type"),
    date_from: date | None = None,
    date_to: date | None = None,
    rating: int | None = Query(None, ge=1, le=5),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lista os registros do usuário, do mais recente para o mais antigo."""
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "date_from não pode ser depois de date_to")

    conditions = [CultureEntry.user_id == user.id]
    if entry_type:
        conditions.append(CultureEntry.type == entry_type)
    if date_from:
        conditions.append(CultureEntry.date >= date_from)
    if date_to:
        conditions.append(CultureEntry.date <= date_to)
    if rating:
        conditions.append(CultureEntry.rating == rating)

    total = db.scalar(select(func.count()).select_from(CultureEntry).where(*conditions))
    items = db.scalars(
        select(CultureEntry)
        .where(*conditions)
        .order_by(CultureEntry.date.desc(), CultureEntry.created_at.desc(), CultureEntry.id)
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    return EntryPage(
        items=[EntryOut.model_validate(e) for e in items],
        total=total,
        page=page,
        limit=limit,
        pages=math.ceil(total / limit),
    )


# ATENÇÃO: /calendar precisa ser declarada ANTES de /{entry_id}, senão o FastAPI
# interpretaria a palavra "calendar" como se fosse um id.
@router.get("/calendar", response_model=dict[str, list[EntryOut]])
def calendar_view(
    month: str = Query(..., pattern=r"^\d{4}-(0[1-9]|1[0-2])$", examples=["2026-11"]),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Registros do mês agrupados por dia: {"2026-11-10": [ {...}, {...} ], ...}.
    Só aparecem os dias que têm registro."""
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
        .order_by(CultureEntry.date, CultureEntry.created_at)
    ).all()

    grouped: dict[str, list[EntryOut]] = defaultdict(list)
    for e in rows:
        grouped[e.date.isoformat()].append(EntryOut.model_validate(e))
    return grouped


@router.post("", response_model=EntryOut, status_code=status.HTTP_201_CREATED)
def create_entry(
    body: EntryCreate,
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
    body: EntryCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Substitui o registro inteiro: o corpo é o mesmo do POST. Campos opcionais
    (venue, notes) que não forem enviados voltam a ficar vazios."""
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
    """Exclusão definitiva (hard delete)."""
    entry = _get_owned(db, user, entry_id)
    db.delete(entry)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
