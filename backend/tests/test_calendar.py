import datetime as dt

import pytest

D = dt.date


def test_calendar_groups_by_day_and_only_returns_the_requested_month(
    client, auth, user, other_user, add_entry
):
    add_entry(user, date=D(2026, 11, 10), title="a")
    add_entry(user, date=D(2026, 11, 10), title="b")
    add_entry(user, date=D(2026, 11, 30), title="last-day")
    add_entry(user, date=D(2026, 12, 1), title="next-month")
    add_entry(user, date=D(2026, 10, 31), title="previous-month")
    add_entry(other_user, date=D(2026, 11, 10), title="someone-elses")

    r = client.get("/entries/calendar?month=2026-11", headers=auth)

    assert r.status_code == 200
    data = r.json()
    assert set(data) == {"2026-11-10", "2026-11-30"}
    assert sorted(e["title"] for e in data["2026-11-10"]) == ["a", "b"]
    assert data["2026-11-30"][0]["title"] == "last-day"


def test_calendar_entries_of_a_day_are_ordered_by_creation(client, auth, user, db_session, add_entry):
    first = add_entry(user, date=D(2026, 11, 10), title="created-first")
    second = add_entry(user, date=D(2026, 11, 10), title="created-second")
    # make the order explicit even when both rows share the same second
    first.created_at = dt.datetime(2026, 11, 10, 9, 0, 0)
    second.created_at = dt.datetime(2026, 11, 10, 18, 0, 0)
    db_session.commit()

    day = client.get("/entries/calendar?month=2026-11", headers=auth).json()["2026-11-10"]
    assert [e["title"] for e in day] == ["created-first", "created-second"]


def test_calendar_month_without_entries_returns_an_empty_object(client, auth):
    assert client.get("/entries/calendar?month=2026-01", headers=auth).json() == {}


def test_calendar_leap_february(client, auth, user, add_entry):
    add_entry(user, date=D(2028, 2, 29), title="29th")
    add_entry(user, date=D(2028, 3, 1), title="march")
    assert set(client.get("/entries/calendar?month=2028-02", headers=auth).json()) == {"2028-02-29"}


def test_calendar_route_is_not_mistaken_for_an_entry_id(client, auth):
    # if /calendar were declared after /{entry_id}, this would be a 404 ("Entry not found")
    assert client.get("/entries/calendar?month=2026-11", headers=auth).status_code == 200


@pytest.mark.parametrize("month", ["2026-13", "2026-00", "2026-1", "202611", "november", ""])
def test_calendar_invalid_month_returns_422(client, auth, month):
    assert client.get(f"/entries/calendar?month={month}", headers=auth).status_code == 422


def test_calendar_without_the_month_param_returns_422(client, auth):
    assert client.get("/entries/calendar", headers=auth).status_code == 422
