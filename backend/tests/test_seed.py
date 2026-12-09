import datetime as dt

from sqlalchemy import select

from app.models import CultureEntry, User
from app.seed import seed
from app.streaks import compute_streaks

TODAY = dt.date(2026, 11, 22)


def _entries(db, user):
    return db.scalars(select(CultureEntry).where(CultureEntry.user_id == user.id)).all()


def test_seed_cria_usuario_e_registros_validos(db_session):
    user, created = seed(db_session, "dev@teste.com", today=TODAY)
    entries = _entries(db_session, user)

    assert created == len(entries) > 20
    assert all(1 <= e.rating <= 5 for e in entries)
    assert all(e.date <= TODAY for e in entries)
    assert len({e.type for e in entries}) >= 5  # variedade de tipos para o calendário
    current, _ = compute_streaks({e.date for e in entries}, TODAY)
    assert current == 6  # sequência de demonstração


def test_seed_nao_duplica_ao_rodar_duas_vezes(db_session):
    user, _ = seed(db_session, "dev@teste.com", today=TODAY)
    before = len(_entries(db_session, user))
    _, created_again = seed(db_session, "dev@teste.com", today=TODAY)
    assert created_again == 0 and len(_entries(db_session, user)) == before


def test_seed_fresh_recria_os_registros(db_session):
    user, first = seed(db_session, "dev@teste.com", today=TODAY)
    _, again = seed(db_session, "dev@teste.com", fresh=True, today=TODAY)
    assert again == first and len(_entries(db_session, user)) == first


def test_seed_usa_conta_existente_sem_criar_outro_usuario(db_session, user):
    seeded_user, created = seed(db_session, user.email, today=TODAY)
    assert seeded_user.id == user.id and created > 0
    assert len(db_session.scalars(select(User)).all()) == 1
