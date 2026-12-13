import datetime as dt

import jwt
import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models import CultureCategory, CultureEntry, User
from app.security import decode_access_token

GOOGLE_CLAIMS = {
    "email": "ada@example.com",
    "email_verified": True,
    "name": "Ada Lovelace",
    "picture": "https://lh3.googleusercontent.com/a/ada",
}


def test_first_login_creates_user_and_issues_jwt(client, db_session, fake_google):
    fake_google(GOOGLE_CLAIMS)

    r = client.post("/auth/callback", json={"id_token": "anything"})

    assert r.status_code == 200
    body = r.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "ada@example.com"
    assert body["user"]["name"] == "Ada Lovelace"
    user = db_session.scalar(select(User))
    assert user is not None and user.id == body["user"]["id"]
    # the issued JWT identifies the user that was just created
    assert decode_access_token(body["access_token"]) == user.id


def test_second_login_reuses_user_and_refreshes_profile(client, db_session, fake_google):
    fake_google(GOOGLE_CLAIMS)
    first = client.post("/auth/callback", json={"id_token": "x"}).json()

    fake_google({**GOOGLE_CLAIMS, "name": "Ada King"})
    second = client.post("/auth/callback", json={"id_token": "x"}).json()

    assert second["user"]["id"] == first["user"]["id"]
    assert second["user"]["name"] == "Ada King"
    assert len(db_session.scalars(select(User)).all()) == 1


def test_invalid_google_token_returns_401(client, db_session, fake_google):
    fake_google(error=True)
    r = client.post("/auth/callback", json={"id_token": "garbage"})
    assert r.status_code == 401
    assert r.json()["detail"] == "Invalid Google token"
    assert db_session.scalar(select(User)) is None


def test_unverified_email_returns_401(client, fake_google):
    fake_google({**GOOGLE_CLAIMS, "email_verified": False})
    r = client.post("/auth/callback", json={"id_token": "x"})
    assert r.status_code == 401
    assert r.json()["detail"] == "Google email is not verified"


def test_body_without_id_token_returns_422(client):
    assert client.post("/auth/callback", json={}).status_code == 422


def test_tampered_jwt_is_rejected():
    forged = jwt.encode({"sub": "u1", "exp": 9999999999}, "another-secret-" * 4, algorithm="HS256")
    with pytest.raises(jwt.PyJWTError):
        decode_access_token(forged)


# ── Schema ──────────────────────────────────────────────────────────
def test_rating_outside_1_to_5_is_rejected_by_the_database(db_session):
    u = User(email="a@example.com", name="A")
    db_session.add(u)
    db_session.commit()
    db_session.add(
        CultureEntry(
            user_id=u.id, category=CultureCategory.books, title="X",
            date=dt.date(2026, 11, 1), rating=6,
        )
    )
    with pytest.raises(IntegrityError):
        db_session.commit()


def test_deleting_a_user_deletes_their_entries(db_session):
    u = User(email="b@example.com", name="B")
    db_session.add(u)
    db_session.commit()
    db_session.add(
        CultureEntry(
            user_id=u.id, category=CultureCategory.theaters, title="The Seagull",
            date=dt.date(2026, 11, 1), rating=5,
        )
    )
    db_session.commit()

    db_session.delete(u)
    db_session.commit()

    assert db_session.scalar(select(CultureEntry)) is None
