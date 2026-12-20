"""Edge cases and KNOWN ISSUES.

Tests marked `xfail(strict=True)` describe the behaviour we WANT but do not have yet:
- today they are reported as "xfailed" (they do not break the suite);
- the day the bug is fixed they become "XPASS(strict)" and fail, which tells you to
  delete the marker. Each marker's `reason` explains the bug and a possible fix.
"""
import datetime as dt

import pytest
from google.auth.exceptions import TransportError

from app.streaks import current_streak

D = dt.date
VALID = {"category": "books", "title": "Dune", "date": "2026-11-08", "rating": 5}


# ── input that should never crash the API ───────────────────────────
@pytest.mark.parametrize(
    "needle",
    ["' OR 1=1 --", "'; DROP TABLE culture_entries; --", '"quoted"', "\\", "%", "_", "😀"],
)
def test_hostile_search_text_is_just_text(client, auth, user, add_entry, needle):
    add_entry(user, title="Dune")
    r = client.get("/entries", params={"q": needle}, headers=auth)
    assert r.status_code == 200
    assert r.json()["total"] == 0
    # ...and the table is still there
    assert client.get("/entries", headers=auth).json()["total"] == 1


def test_search_text_of_exactly_100_characters_is_accepted(client, auth):
    assert client.get("/entries", params={"q": "a" * 100}, headers=auth).status_code == 200
    assert client.get("/entries", params={"q": "a" * 101}, headers=auth).status_code == 422


@pytest.mark.parametrize("entry_id", ["nonexistent", "x" * 300, "0", "null", "undefined"])
def test_unknown_or_strange_ids_are_a_clean_404(client, auth, entry_id):
    assert client.get(f"/entries/{entry_id}", headers=auth).status_code == 404


def test_leap_day_is_a_valid_entry_date(client, auth):
    r = client.post("/entries", json={**VALID, "date": "2028-02-29"}, headers=auth)
    assert r.status_code == 201 and r.json()["date"] == "2028-02-29"


def test_entry_in_the_far_past_and_future_is_accepted_but_does_not_count_for_the_streak(
    client, auth
):
    for date in ("1999-12-31", "2099-01-01"):
        assert client.post("/entries", json={**VALID, "date": date}, headers=auth).status_code == 201
    s = client.get("/stats?today=2026-11-22", headers=auth).json()
    assert s["total"] == 2 and s["streak"] == 0 and s["this_month"] == 0


# ── the client cannot choose server-controlled fields ───────────────
def test_post_ignores_id_and_created_at_sent_by_the_client(client, auth):
    body = {**VALID, "id": "forced-id", "created_at": "2000-01-01T00:00:00"}
    created = client.post("/entries", json=body, headers=auth).json()
    assert created["id"] != "forced-id"
    assert not created["created_at"].startswith("2000-01-01")


def test_put_ignores_id_and_created_at_sent_by_the_client(client, auth, user, add_entry):
    entry = add_entry(user, title="original")
    before = client.get(f"/entries/{entry.id}", headers=auth).json()
    body = {**VALID, "id": "forced-id", "created_at": "2000-01-01T00:00:00"}
    after = client.put(f"/entries/{entry.id}", json=body, headers=auth).json()
    assert after["id"] == entry.id and after["created_at"] == before["created_at"]


# ── auth edge cases ─────────────────────────────────────────────────
def test_login_without_a_name_falls_back_to_the_email_prefix(client, fake_google):
    fake_google({"email": "grace.hopper@example.com", "email_verified": True})
    r = client.post("/auth/callback", json={"id_token": "x"}).json()
    assert r["user"]["name"] == "grace.hopper" and r["user"]["avatar_url"] is None


@pytest.mark.parametrize(
    "claims",
    [
        {"name": "No Email", "email_verified": True},
        {"email": "", "email_verified": True},
        {"email": "a@example.com"},  # email_verified missing
    ],
)
def test_login_without_a_verified_email_returns_401(client, fake_google, claims):
    fake_google(claims)
    assert client.post("/auth/callback", json={"id_token": "x"}).status_code == 401


def test_a_later_login_without_a_photo_clears_the_avatar(client, fake_google):
    claims = {"email": "a@example.com", "email_verified": True, "name": "A", "picture": "https://x/y.png"}
    fake_google(claims)
    assert client.post("/auth/callback", json={"id_token": "x"}).json()["user"]["avatar_url"]
    fake_google({k: v for k, v in claims.items() if k != "picture"})
    assert client.post("/auth/callback", json={"id_token": "x"}).json()["user"]["avatar_url"] is None


def test_the_login_token_opens_the_api(client, fake_google):
    fake_google({"email": "a@example.com", "email_verified": True, "name": "A"})
    token = client.post("/auth/callback", json={"id_token": "x"}).json()["access_token"]
    r = client.get("/entries", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200


# ── KNOWN ISSUES (see the module docstring) ─────────────────────────
@pytest.mark.xfail(
    strict=True,
    reason=(
        "SQLite's lower() and LIKE only fold ASCII, so searching 'ópera' does not find "
        "'ÓPERA' (and 'são' does not find 'SÃO'). PostgreSQL is fine. Fix: add a "
        "normalised/casefolded search column, or compare with Python's str.casefold()."
    ),
)
@pytest.mark.parametrize(
    "stored,needle",
    [("ÓPERA do Malandro", "ópera"), ("Festival em SÃO PAULO", "são paulo"), ("AÇÃO", "ação")],
)
def test_search_ignores_case_for_accented_letters(client, auth, user, add_entry, stored, needle):
    add_entry(user, title=stored)
    assert client.get("/entries", params={"q": needle}, headers=auth).json()["total"] == 1


@pytest.mark.xfail(
    strict=True,
    raises=OverflowError,
    reason=(
        "current_streak() computes `today - 1 day`, which overflows for date.min, so "
        "GET /stats?today=0001-01-01 is a 500. Fix: guard `today == date.min` or catch it."
    ),
)
def test_streak_of_the_first_possible_date_does_not_crash():
    assert current_streak([], dt.date.min) == 0


@pytest.mark.xfail(
    strict=True,
    raises=OverflowError,
    reason="Same overflow, seen from the route: /stats?today=0001-01-01 answers 500, not 200.",
)
def test_stats_for_the_first_possible_date_does_not_crash(client, auth):
    assert client.get("/stats?today=0001-01-01", headers=auth).status_code == 200


@pytest.mark.xfail(
    strict=True,
    raises=TransportError,
    reason=(
        "Only ValueError is caught around the Google verification. If Google's certificate "
        "endpoint is unreachable, google-auth raises TransportError and the login is a 500. "
        "Fix: catch GoogleAuthError and answer 503."
    ),
)
def test_google_being_unreachable_is_not_a_server_crash(client, monkeypatch):
    def unreachable(token):
        raise TransportError("could not fetch Google's public certificates")

    monkeypatch.setattr("app.google.verify_google_token", unreachable)
    r = client.post("/auth/callback", json={"id_token": "x"})
    assert r.status_code in (401, 503)
