"""Pins the API contract documented in the README, so it cannot drift by accident."""
import pytest

CATEGORIES = [
    "movies", "series", "books", "theaters", "exhibitions", "concerts", "games", "others",
]


@pytest.fixture
def spec(client):
    return client.get("/openapi.json").json()


def _params(spec, path, method):
    return {p["name"] for p in spec["paths"][path][method].get("parameters", [])}


def test_documented_routes_and_methods_exist(spec):
    expected = {
        "/health": {"get"},
        "/auth/callback": {"post"},
        "/entries": {"get", "post"},
        "/entries/calendar": {"get"},
        "/entries/{entry_id}": {"get", "put", "delete"},
        "/stats": {"get"},
    }
    assert {path: set(methods) for path, methods in spec["paths"].items()} == expected


def test_list_entries_query_params(spec):
    assert _params(spec, "/entries", "get") == {
        "category", "date_from", "date_to", "min_rating", "q", "sort", "page", "limit",
    }


def test_calendar_and_stats_query_params(spec):
    assert _params(spec, "/entries/calendar", "get") == {"month"}
    assert _params(spec, "/stats", "get") == {"today"}


def test_category_values(spec):
    assert spec["components"]["schemas"]["CultureCategory"]["enum"] == CATEGORIES


def test_entry_input_fields(spec):
    schema = spec["components"]["schemas"]["EntryInput"]
    assert set(schema["properties"]) == {
        "category", "title", "date", "creator_or_venue", "notes", "rating",
    }
    assert set(schema["required"]) == {"category", "title", "date", "rating"}


def test_entry_fields(spec):
    schema = spec["components"]["schemas"]["EntryOut"]
    assert set(schema["properties"]) == {
        "id", "category", "title", "date", "creator_or_venue", "notes", "rating", "created_at",
    }


def test_page_and_stats_response_fields(spec):
    schemas = spec["components"]["schemas"]
    assert set(schemas["EntryPage"]["properties"]) == {"items", "total", "page", "limit"}
    assert set(schemas["StatsOut"]["properties"]) == {
        "total", "average_rating", "this_month", "streak", "by_category", "top_category",
    }


def test_success_status_codes(spec):
    assert "201" in spec["paths"]["/entries"]["post"]["responses"]
    assert "204" in spec["paths"]["/entries/{entry_id}"]["delete"]["responses"]
