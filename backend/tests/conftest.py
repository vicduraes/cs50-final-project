import os

# Must come BEFORE importing `app` (Settings reads the environment at import time).
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-test-secret-test-secret-123456")
os.environ.setdefault("GOOGLE_CLIENT_ID", "test-client-id.apps.googleusercontent.com")
os.environ["DATABASE_URL"] = "sqlite://"

import datetime as dt

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app import models  # noqa: F401
from app.models import CultureCategory, CultureEntry, User
from app.security import create_access_token


@pytest.fixture
def db_session():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )

    @event.listens_for(engine, "connect")
    def _fk(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, expire_on_commit=False)
    session = Session()
    yield session
    session.close()
    engine.dispose()


@pytest.fixture
def client(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def fake_google(monkeypatch):
    """Replace the real Google verification. Usage: fake_google(claims) or fake_google(error=True)."""

    def _install(claims=None, error=False):
        def _verify(token):
            if error:
                raise ValueError("invalid token")
            return claims

        monkeypatch.setattr("app.google.verify_google_token", _verify)

    return _install


def _bearer(user):
    return {"Authorization": f"Bearer {create_access_token(user.id)[0]}"}


@pytest.fixture
def user(db_session):
    u = User(email="ada@example.com", name="Ada Lovelace")
    db_session.add(u)
    db_session.commit()
    return u


@pytest.fixture
def other_user(db_session):
    u = User(email="grace@example.com", name="Grace Hopper")
    db_session.add(u)
    db_session.commit()
    return u


@pytest.fixture
def auth(user):
    return _bearer(user)


@pytest.fixture
def other_auth(other_user):
    return _bearer(other_user)


@pytest.fixture
def add_entry(db_session):
    """Create an entry straight in the database: add_entry(user, date=..., rating=...)."""

    def _add(owner, **overrides):
        data = dict(
            category=CultureCategory.movies, title="Movie", date=dt.date(2026, 11, 1), rating=4
        )
        data.update(overrides)
        entry = CultureEntry(user_id=owner.id, **data)
        db_session.add(entry)
        db_session.commit()
        return entry

    return _add
