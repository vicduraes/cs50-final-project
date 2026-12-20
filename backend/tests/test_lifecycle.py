"""End-to-end flows through the HTTP API: what the frontend actually does, in order.

Each test crosses several routes, so they catch bugs that per-route tests miss
(for example an edit that updates the list but leaves the calendar or the stats stale).
"""
import datetime as dt

from app.models import CultureCategory
from app.seed import seed

D = dt.date
ENTRY = {
    "category": "books",
    "title": "Torto Arado",
    "date": "2026-11-08",
    "creator_or_venue": "Kindle",
    "notes": "Read it in three days.",
    "rating": 4,
}


def stats(client, auth, today):
    return client.get(f"/stats?today={today}", headers=auth).json()


def calendar(client, auth, month):
    return client.get(f"/entries/calendar?month={month}", headers=auth).json()


def test_create_edit_delete_keeps_list_calendar_and_stats_in_sync(client, auth):
    # create
    created = client.post("/entries", json=ENTRY, headers=auth).json()
    entry_id = created["id"]
    assert client.get("/entries", headers=auth).json()["total"] == 1
    assert list(calendar(client, auth, "2026-11")) == ["2026-11-08"]
    s = stats(client, auth, "2026-11-08")
    assert (s["total"], s["this_month"], s["streak"], s["average_rating"]) == (1, 1, 1, 4.0)
    assert s["by_category"]["books"] == 1 and s["top_category"] == "books"

    # edit: another category, month and rating
    moved = {**ENTRY, "category": "games", "date": "2026-12-01", "rating": 2}
    r = client.put(f"/entries/{entry_id}", json=moved, headers=auth)
    assert r.status_code == 200
    assert r.json()["id"] == entry_id and r.json()["created_at"] == created["created_at"]
    assert calendar(client, auth, "2026-11") == {}
    assert list(calendar(client, auth, "2026-12")) == ["2026-12-01"]
    s = stats(client, auth, "2026-12-01")
    assert s["by_category"]["books"] == 0 and s["by_category"]["games"] == 1
    assert (s["top_category"], s["average_rating"]) == ("games", 2.0)

    # delete
    assert client.delete(f"/entries/{entry_id}", headers=auth).status_code == 204
    assert client.get(f"/entries/{entry_id}", headers=auth).status_code == 404
    assert client.delete(f"/entries/{entry_id}", headers=auth).status_code == 404  # not idempotent
    assert client.get("/entries", headers=auth).json()["total"] == 0
    assert calendar(client, auth, "2026-12") == {}
    s = stats(client, auth, "2026-12-01")
    assert (s["total"], s["average_rating"], s["top_category"], s["streak"]) == (0, None, None, 0)


def test_a_second_user_sees_and_changes_nothing_of_the_first(
    client, auth, other_auth, user, add_entry
):
    mine = add_entry(user, date=D(2026, 11, 8), title="mine")

    assert client.get("/entries", headers=other_auth).json()["total"] == 0
    assert calendar(client, other_auth, "2026-11") == {}
    assert stats(client, other_auth, "2026-11-08")["total"] == 0
    assert client.get(f"/entries/{mine.id}", headers=other_auth).status_code == 404
    assert client.put(f"/entries/{mine.id}", json=ENTRY, headers=other_auth).status_code == 404
    assert client.delete(f"/entries/{mine.id}", headers=other_auth).status_code == 404

    # and the owner still has it, unchanged
    still = client.get(f"/entries/{mine.id}", headers=auth).json()
    assert still["title"] == "mine"


def test_paging_through_entries_with_identical_dates_has_no_gaps_or_duplicates(
    client, auth, user, add_entry
):
    # same date, same rating and (on SQLite) the same created_at second: only the id
    # tie-breaker keeps the order stable between pages
    for i in range(45):
        add_entry(user, date=D(2026, 11, 8), rating=4, title=f"e{i}")

    for sort in ("recent", "rating"):
        seen = []
        for page in range(1, 6):
            data = client.get(f"/entries?sort={sort}&limit=10&page={page}", headers=auth).json()
            assert data["total"] == 45
            seen += [e["id"] for e in data["items"]]
        assert len(seen) == 45 and len(set(seen)) == 45, f"sort={sort}"


def test_feed_filters_survive_pagination(client, auth, user, add_entry):
    for i in range(12):
        add_entry(user, category=CultureCategory.books, rating=5, title=f"book {i}")
        add_entry(user, category=CultureCategory.movies, rating=2, title=f"movie {i}")

    page1 = client.get("/entries?category=books&min_rating=4&limit=5&page=1", headers=auth).json()
    page3 = client.get("/entries?category=books&min_rating=4&limit=5&page=3", headers=auth).json()

    assert page1["total"] == 12 and len(page1["items"]) == 5
    assert len(page3["items"]) == 2  # 12 = 5 + 5 + 2
    assert all(e["category"] == "books" and e["rating"] >= 4 for e in page1["items"] + page3["items"])


def test_seeded_data_shows_up_correctly_in_every_endpoint(client, auth, user, db_session):
    today = D(2026, 11, 22)
    _, created = seed(db_session, user.email, today=today)

    feed = client.get("/entries?limit=100", headers=auth).json()
    s = stats(client, auth, today.isoformat())

    assert feed["total"] == created == len(feed["items"])
    assert s["total"] == created and sum(s["by_category"].values()) == created
    assert all(count > 0 for count in s["by_category"].values())  # every category is used
    assert s["streak"] == 6
    assert s["this_month"] == len([e for e in feed["items"] if e["date"].startswith("2026-11")])
    in_november = calendar(client, auth, "2026-11")
    assert sum(len(day) for day in in_november.values()) == s["this_month"]


def test_title_and_notes_round_trip_unicode_and_line_breaks(client, auth):
    body = {**ENTRY, "title": "Ação & Emoção 🎭", "notes": "linha 1\nlinha 2\n\nlinha 4 — “aspas”"}
    created = client.post("/entries", json=body, headers=auth).json()
    fetched = client.get(f"/entries/{created['id']}", headers=auth).json()
    assert fetched["title"] == body["title"]
    assert fetched["notes"] == body["notes"]
