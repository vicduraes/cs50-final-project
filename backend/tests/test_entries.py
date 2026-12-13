import datetime as dt

import pytest

from app.models import CultureCategory, CultureEntry

D = dt.date
VALID = {
    "category": "theaters",
    "title": "The Seagull",
    "date": "2026-11-08",
    "creator_or_venue": "SESC Pinheiros",
    "notes": "Great performances",
    "rating": 5,
}


# ── Authentication ──────────────────────────────────────────────────
@pytest.mark.parametrize(
    "method,path",
    [
        ("get", "/entries"),
        ("post", "/entries"),
        ("get", "/entries/abc"),
        ("put", "/entries/abc"),
        ("delete", "/entries/abc"),
        ("get", "/entries/calendar?month=2026-11"),
        ("get", "/stats"),
    ],
)
def test_routes_require_a_token(client, method, path):
    assert getattr(client, method)(path).status_code == 401


def test_invalid_token_returns_401(client):
    r = client.get("/entries", headers={"Authorization": "Bearer garbage"})
    assert r.status_code == 401
    assert r.json()["detail"] == "Missing or invalid token"


# ── POST ────────────────────────────────────────────────────────────
def test_create_entry(client, auth, db_session, user):
    r = client.post("/entries", json=VALID, headers=auth)
    assert r.status_code == 201
    body = r.json()
    assert body["title"] == "The Seagull" and body["category"] == "theaters" and body["rating"] == 5
    assert body["creator_or_venue"] == "SESC Pinheiros"
    assert body["id"] and body["created_at"]
    assert db_session.get(CultureEntry, body["id"]).user_id == user.id  # owner comes from the token


def test_create_ignores_a_user_id_sent_in_the_body(client, auth, other_user, db_session, user):
    r = client.post("/entries", json={**VALID, "user_id": other_user.id}, headers=auth)
    assert db_session.get(CultureEntry, r.json()["id"]).user_id == user.id


def test_blank_creator_or_venue_and_notes_become_null(client, auth):
    r = client.post("/entries", json={**VALID, "creator_or_venue": "  ", "notes": ""}, headers=auth)
    assert r.json()["creator_or_venue"] is None and r.json()["notes"] is None


def test_title_is_trimmed(client, auth):
    r = client.post("/entries", json={**VALID, "title": "  Anora  "}, headers=auth)
    assert r.json()["title"] == "Anora"


@pytest.mark.parametrize("category", [c.value for c in CultureCategory])
def test_every_category_can_be_created(client, auth, category):
    r = client.post("/entries", json={**VALID, "category": category}, headers=auth)
    assert r.status_code == 201 and r.json()["category"] == category


@pytest.mark.parametrize(
    "patch",
    [
        {"rating": 0},
        {"rating": 6},
        {"category": "movie"},  # singular: the old name is no longer valid
        {"category": "cinema"},  # old Portuguese value
        {"category": "dance"},  # not a category: dance goes under "others"
        {"title": ""},
        {"title": "   "},
        {"date": "11/08/2026"},
        {"date": "2026-02-30"},
        {"title": "x" * 256},
        {"notes": "x" * 2001},
        {"creator_or_venue": "x" * 256},
    ],
)
def test_create_with_invalid_data_returns_422(client, auth, patch):
    assert client.post("/entries", json={**VALID, **patch}, headers=auth).status_code == 422


def test_notes_at_the_limit_are_accepted(client, auth):
    r = client.post("/entries", json={**VALID, "notes": "x" * 2000}, headers=auth)
    assert r.status_code == 201


def test_create_without_a_required_field_returns_422(client, auth):
    body = {k: v for k, v in VALID.items() if k != "rating"}
    assert client.post("/entries", json=body, headers=auth).status_code == 422


# ── GET /entries (list) ─────────────────────────────────────────────
def test_empty_list(client, auth):
    r = client.get("/entries", headers=auth)
    assert r.json() == {"items": [], "total": 0, "page": 1, "limit": 20}


def test_list_only_shows_the_users_own_entries(client, auth, user, other_user, add_entry):
    add_entry(user, title="Mine")
    add_entry(other_user, title="Someone else's")
    titles = [e["title"] for e in client.get("/entries", headers=auth).json()["items"]]
    assert titles == ["Mine"]


def test_list_is_ordered_newest_first(client, auth, user, add_entry):
    add_entry(user, date=D(2026, 11, 1))
    add_entry(user, date=D(2026, 11, 5))
    add_entry(user, date=D(2026, 11, 3))
    dates = [e["date"] for e in client.get("/entries", headers=auth).json()["items"]]
    assert dates == ["2026-11-05", "2026-11-03", "2026-11-01"]


def test_filter_by_category(client, auth, user, add_entry):
    add_entry(user, category=CultureCategory.books, title="B")
    add_entry(user, category=CultureCategory.movies, title="M")
    r = client.get("/entries?category=books", headers=auth).json()
    assert [e["title"] for e in r["items"]] == ["B"] and r["total"] == 1


def test_filter_by_min_rating_is_inclusive(client, auth, user, add_entry):
    for rating in (2, 3, 4, 5):
        add_entry(user, rating=rating, title=f"r{rating}")
    r = client.get("/entries?min_rating=4", headers=auth).json()
    assert sorted(e["title"] for e in r["items"]) == ["r4", "r5"] and r["total"] == 2


def test_filter_by_date_range_includes_both_ends(client, auth, user, add_entry):
    for d in (D(2026, 10, 31), D(2026, 11, 1), D(2026, 11, 15), D(2026, 11, 30), D(2026, 12, 1)):
        add_entry(user, date=d)
    r = client.get("/entries?date_from=2026-11-01&date_to=2026-11-30", headers=auth).json()
    assert r["total"] == 3


def test_combined_filters(client, auth, user, add_entry):
    add_entry(user, category=CultureCategory.books, rating=5, date=D(2026, 11, 10), title="target")
    add_entry(user, category=CultureCategory.books, rating=2, date=D(2026, 11, 10))
    add_entry(user, category=CultureCategory.movies, rating=5, date=D(2026, 11, 10))
    r = client.get("/entries?category=books&min_rating=5&date_from=2026-11-01", headers=auth).json()
    assert [e["title"] for e in r["items"]] == ["target"]


def test_inverted_date_range_returns_422(client, auth):
    r = client.get("/entries?date_from=2026-12-01&date_to=2026-11-01", headers=auth)
    assert r.status_code == 422


@pytest.mark.parametrize(
    "qs",
    ["min_rating=0", "min_rating=6", "category=movie", "category=dance", "sort=oldest",
     "page=0", "limit=0", "limit=101"],
)
def test_invalid_query_params_return_422(client, auth, qs):
    assert client.get(f"/entries?{qs}", headers=auth).status_code == 422


# ── GET /entries?q= (text search) ───────────────────────────────────
def test_search_matches_title_creator_or_venue_and_notes(client, auth, user, add_entry):
    add_entry(user, title="Dune")
    add_entry(user, title="Other", creator_or_venue="Denis Villeneuve")
    add_entry(user, title="Another", notes="Loved the sandworms")
    add_entry(user, title="Unrelated")

    def titles(q):
        r = client.get("/entries", params={"q": q}, headers=auth).json()
        return sorted(e["title"] for e in r["items"])

    assert titles("dune") == ["Dune"]
    assert titles("villeneuve") == ["Other"]
    assert titles("sandworm") == ["Another"]
    assert titles("nothing matches this") == []


def test_search_is_case_insensitive_and_trimmed(client, auth, user, add_entry):
    add_entry(user, title="The Bear")
    for q in ("THE BEAR", "the bear", "  the bear  "):
        r = client.get("/entries", params={"q": q}, headers=auth).json()
        assert r["total"] == 1, q


def test_blank_search_is_ignored(client, auth, user, add_entry):
    add_entry(user, title="A")
    add_entry(user, title="B")
    for q in ("", "   "):
        assert client.get("/entries", params={"q": q}, headers=auth).json()["total"] == 2


def test_search_treats_percent_and_underscore_literally(client, auth, user, add_entry):
    add_entry(user, title="100% Wolf")
    add_entry(user, title="snake_case")
    add_entry(user, title="Plain")

    def titles(q):
        r = client.get("/entries", params={"q": q}, headers=auth).json()
        return [e["title"] for e in r["items"]]

    assert titles("%") == ["100% Wolf"]
    assert titles("_") == ["snake_case"]


def test_search_only_looks_at_the_users_own_entries(client, auth, other_user, add_entry):
    add_entry(other_user, title="Secret title")
    assert client.get("/entries", params={"q": "secret"}, headers=auth).json()["total"] == 0


def test_search_that_is_too_long_returns_422(client, auth):
    assert client.get("/entries", params={"q": "x" * 101}, headers=auth).status_code == 422


# ── GET /entries?sort= ──────────────────────────────────────────────
def test_sort_by_rating_then_newest(client, auth, user, add_entry):
    add_entry(user, title="old-5", rating=5, date=D(2026, 11, 1))
    add_entry(user, title="new-5", rating=5, date=D(2026, 11, 9))
    add_entry(user, title="new-3", rating=3, date=D(2026, 11, 20))
    r = client.get("/entries?sort=rating", headers=auth).json()
    assert [e["title"] for e in r["items"]] == ["new-5", "old-5", "new-3"]


def test_default_sort_is_recent(client, auth, user, add_entry):
    add_entry(user, title="old-5", rating=5, date=D(2026, 11, 1))
    add_entry(user, title="new-3", rating=3, date=D(2026, 11, 20))
    a = client.get("/entries", headers=auth).json()["items"]
    b = client.get("/entries?sort=recent", headers=auth).json()["items"]
    assert [e["title"] for e in a] == ["new-3", "old-5"] == [e["title"] for e in b]


def test_filters_and_sort_combine_with_pagination(client, auth, user, add_entry):
    for i in range(5):
        add_entry(user, title=f"book-{i}", category=CultureCategory.books, rating=i + 1)
    add_entry(user, title="movie", category=CultureCategory.movies, rating=5)
    r = client.get("/entries?category=books&sort=rating&limit=2&page=2", headers=auth).json()
    assert r["total"] == 5
    assert [e["title"] for e in r["items"]] == ["book-2", "book-1"]


# ── Pagination ──────────────────────────────────────────────────────
def test_pagination(client, auth, user, add_entry):
    for i in range(5):
        add_entry(user, date=D(2026, 11, 1 + i), title=f"e{i}")
    p1 = client.get("/entries?limit=2&page=1", headers=auth).json()
    p3 = client.get("/entries?limit=2&page=3", headers=auth).json()
    p9 = client.get("/entries?limit=2&page=9", headers=auth).json()
    assert (p1["total"], p1["page"], p1["limit"], len(p1["items"])) == (5, 1, 2, 2)
    assert [e["title"] for e in p1["items"]] == ["e4", "e3"]
    assert [e["title"] for e in p3["items"]] == ["e0"]
    assert p9["items"] == [] and p9["total"] == 5  # a page past the end: empty, no error


# ── GET /entries/{id} ───────────────────────────────────────────────
def test_detail(client, auth, user, add_entry):
    e = add_entry(user, title="Detail")
    r = client.get(f"/entries/{e.id}", headers=auth)
    assert r.status_code == 200 and r.json()["title"] == "Detail"


def test_detail_of_another_users_entry_returns_404(client, auth, other_user, add_entry):
    e = add_entry(other_user)
    r = client.get(f"/entries/{e.id}", headers=auth)
    assert r.status_code == 404 and r.json()["detail"] == "Entry not found"


def test_detail_of_a_missing_entry_returns_404(client, auth):
    assert client.get("/entries/does-not-exist", headers=auth).status_code == 404


# ── PUT ─────────────────────────────────────────────────────────────
def test_update_entry(client, auth, user, add_entry, db_session):
    e = add_entry(user, title="Old", rating=2)
    r = client.put(f"/entries/{e.id}", json={**VALID, "title": "New", "rating": 4}, headers=auth)
    assert r.status_code == 200
    assert r.json()["title"] == "New" and r.json()["rating"] == 4
    db_session.refresh(e)
    assert e.title == "New" and e.category == CultureCategory.theaters


def test_put_replaces_everything_and_clears_omitted_optionals(client, auth, user, add_entry):
    e = add_entry(user, creator_or_venue="Somewhere", notes="A note")
    body = {k: v for k, v in VALID.items() if k not in ("creator_or_venue", "notes")}
    r = client.put(f"/entries/{e.id}", json=body, headers=auth)
    assert r.json()["creator_or_venue"] is None and r.json()["notes"] is None


def test_update_does_not_change_the_owner(client, auth, user, add_entry, db_session):
    e = add_entry(user)
    client.put(f"/entries/{e.id}", json=VALID, headers=auth)
    db_session.refresh(e)
    assert e.user_id == user.id


def test_updating_another_users_entry_returns_404_and_changes_nothing(
    client, auth, other_user, add_entry, db_session
):
    e = add_entry(other_user, title="Original")
    assert client.put(f"/entries/{e.id}", json=VALID, headers=auth).status_code == 404
    db_session.refresh(e)
    assert e.title == "Original"


def test_update_with_invalid_data_returns_422(client, auth, user, add_entry):
    e = add_entry(user)
    r = client.put(f"/entries/{e.id}", json={**VALID, "rating": 9}, headers=auth)
    assert r.status_code == 422


# ── DELETE ──────────────────────────────────────────────────────────
def test_delete_entry(client, auth, user, add_entry, db_session):
    e = add_entry(user)
    entry_id = e.id
    r = client.delete(f"/entries/{entry_id}", headers=auth)
    assert r.status_code == 204 and r.content == b""
    assert db_session.get(CultureEntry, entry_id) is None
    assert client.delete(f"/entries/{entry_id}", headers=auth).status_code == 404


def test_deleting_another_users_entry_returns_404_and_keeps_it(
    client, auth, other_user, add_entry, db_session
):
    e = add_entry(other_user)
    assert client.delete(f"/entries/{e.id}", headers=auth).status_code == 404
    assert db_session.get(CultureEntry, e.id) is not None
