import datetime as dt

from app.models import CultureCategory

D = dt.date
TODAY = D(2026, 11, 22)
ALL_CATEGORIES = [c.value for c in CultureCategory]


def stats(client, auth, today=TODAY):
    return client.get(f"/stats?today={today}", headers=auth).json()


def test_stats_for_a_user_with_no_entries(client, auth):
    r = stats(client, auth)
    assert r["total"] == 0
    assert r["average_rating"] is None
    assert r["this_month"] == 0
    assert r["streak"] == 0
    assert r["top_category"] is None
    assert r["by_category"] == {c: 0 for c in ALL_CATEGORIES}


def test_stats_response_has_exactly_the_documented_fields(client, auth):
    assert set(stats(client, auth)) == {
        "total", "average_rating", "this_month", "streak", "by_category", "top_category",
    }


def test_by_category_always_lists_every_category_in_order(client, auth, user, add_entry):
    add_entry(user, category=CultureCategory.games)
    assert list(stats(client, auth)["by_category"]) == [
        "movies", "series", "books", "theaters", "exhibitions", "concerts", "games", "others",
    ]


def test_totals_by_category_and_average(client, auth, user, other_user, add_entry):
    add_entry(user, category=CultureCategory.theaters, rating=4)
    add_entry(user, category=CultureCategory.books, rating=5)
    add_entry(user, category=CultureCategory.books, rating=5)
    add_entry(other_user, category=CultureCategory.books, rating=1)  # must not leak in

    r = stats(client, auth)

    assert r["total"] == 3
    assert r["by_category"]["books"] == 2 and r["by_category"]["theaters"] == 1
    assert r["by_category"]["movies"] == 0
    assert r["average_rating"] == 4.67  # (4 + 5 + 5) / 3 rounded to 2 places


def test_top_category_is_the_most_logged(client, auth, user, add_entry):
    add_entry(user, category=CultureCategory.games)
    add_entry(user, category=CultureCategory.concerts)
    add_entry(user, category=CultureCategory.concerts)
    assert stats(client, auth)["top_category"] == "concerts"


def test_top_category_ties_go_to_the_first_in_declaration_order(client, auth, user, add_entry):
    add_entry(user, category=CultureCategory.games)
    add_entry(user, category=CultureCategory.books)
    add_entry(user, category=CultureCategory.others)
    assert stats(client, auth)["top_category"] == "books"  # books comes before games and others


def test_this_month_counts_the_month_of_today_only(client, auth, user, add_entry):
    add_entry(user, date=D(2026, 10, 31))  # previous month
    add_entry(user, date=D(2026, 11, 1))   # first day
    add_entry(user, date=D(2026, 11, 22))  # today
    add_entry(user, date=D(2026, 11, 30))  # later in the same month still counts
    add_entry(user, date=D(2026, 12, 1))   # next month
    assert stats(client, auth)["this_month"] == 3


def test_this_month_follows_the_today_param(client, auth, user, add_entry):
    add_entry(user, date=D(2026, 12, 2))
    assert stats(client, auth, today=D(2026, 12, 15))["this_month"] == 1
    assert stats(client, auth, today=D(2026, 11, 15))["this_month"] == 0


def test_streak_through_the_route(client, auth, user, add_entry):
    for day in (22, 21, 20):  # current run of 3 (two entries on the 22nd count once)
        add_entry(user, date=D(2026, 11, day))
    add_entry(user, date=D(2026, 11, 22))
    for day in (17, 16, 15, 14):  # an older run, after a gap
        add_entry(user, date=D(2026, 11, day))
    assert stats(client, auth)["streak"] == 3


def test_streak_survives_a_day_without_entry_yet(client, auth, user, add_entry):
    add_entry(user, date=D(2026, 11, 21))
    add_entry(user, date=D(2026, 11, 20))
    assert stats(client, auth)["streak"] == 2  # today (22nd) is still empty but not over


def test_streak_resets_after_a_full_empty_day(client, auth, user, add_entry):
    add_entry(user, date=D(2026, 11, 20))
    assert stats(client, auth)["streak"] == 0


def test_stats_today_param_is_validated(client, auth):
    assert client.get("/stats?today=yesterday", headers=auth).status_code == 422


def test_stats_without_today_uses_the_server_date(client, auth, user, add_entry):
    add_entry(user, date=dt.date.today())
    r = client.get("/stats", headers=auth).json()
    assert r["total"] == 1 and r["streak"] == 1 and r["this_month"] == 1
