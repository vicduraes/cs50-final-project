import datetime as dt

from sqlalchemy import select

from app.models import CultureCategory, CultureEntry, User
from app.seed import seed
from app.streaks import current_streak

TODAY = dt.date(2026, 11, 22)


def _entries(db, user):
    return db.scalars(select(CultureEntry).where(CultureEntry.user_id == user.id)).all()


def test_seed_creates_a_user_and_valid_entries(db_session):
    user, created = seed(db_session, "dev@example.com", today=TODAY)
    entries = _entries(db_session, user)

    assert created == len(entries) > 20
    assert all(1 <= e.rating <= 5 for e in entries)
    assert all(e.date <= TODAY for e in entries)
    # every category shows up, so the calendar and the profile have something to draw
    assert {e.category for e in entries} == set(CultureCategory)
    assert current_streak({e.date for e in entries}, TODAY) == 6  # demo streak


def test_seed_does_not_duplicate_when_run_twice(db_session):
    user, _ = seed(db_session, "dev@example.com", today=TODAY)
    before = len(_entries(db_session, user))
    _, created_again = seed(db_session, "dev@example.com", today=TODAY)
    assert created_again == 0 and len(_entries(db_session, user)) == before


def test_seed_fresh_recreates_the_entries(db_session):
    user, first = seed(db_session, "dev@example.com", today=TODAY)
    _, again = seed(db_session, "dev@example.com", fresh=True, today=TODAY)
    assert again == first and len(_entries(db_session, user)) == first


def test_seed_uses_an_existing_account_without_creating_another_user(db_session, user):
    seeded_user, created = seed(db_session, user.email, today=TODAY)
    assert seeded_user.id == user.id and created > 0
    assert len(db_session.scalars(select(User)).all()) == 1


def test_seed_sample_text_is_in_english(db_session):
    user, _ = seed(db_session, "dev@example.com", today=TODAY)
    notes = " ".join(e.notes or "" for e in _entries(db_session, user))
    for portuguese in ("Atuações", "Leitura", "incrível", "Edição"):
        assert portuguese not in notes
