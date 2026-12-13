"""Migration tests: run Alembic against an in-memory SQLite database.

The open connection is handed to alembic/env.py through `config.attributes`, so the
whole upgrade/downgrade happens on one in-memory database and nothing touches disk.
"""
from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.pool import StaticPool

from app.database import Base
from app import models  # noqa: F401

BACKEND_DIR = Path(__file__).resolve().parent.parent

# Old (0001) value -> expected value after 0002
OLD_TO_NEW = {
    "cinema": "movies",
    "streaming": "series",
    "livro": "books",
    "teatro": "theaters",
    "exposicao": "exhibitions",
    "outro": "others",
    "danca": "others",
}


@pytest.fixture
def conn():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    with engine.connect() as connection:
        connection.execute(text("PRAGMA foreign_keys=ON"))
        yield connection
    engine.dispose()


@pytest.fixture
def alembic_cfg(conn):
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    cfg.attributes["connection"] = conn
    return cfg


def _insert_old_rows(conn):
    """Rows as the app wrote them at revision 0001 (Portuguese values, `type`/`venue`)."""
    conn.execute(text("INSERT INTO users (id, email, name) VALUES ('u1', 'a@example.com', 'A')"))
    for i, old in enumerate(OLD_TO_NEW):
        conn.execute(
            text(
                "INSERT INTO culture_entries (id, user_id, type, title, date, venue, notes, rating) "
                "VALUES (:id, 'u1', :type, :title, '2026-11-01', :venue, 'note', 4)"
            ),
            {"id": f"e{i}", "type": old, "title": f"title-{old}", "venue": f"venue-{old}"},
        )
    conn.commit()


def _columns(conn):
    return {c["name"] for c in inspect(conn).get_columns("culture_entries")}


def test_upgrade_renames_columns_and_converts_every_value(conn, alembic_cfg):
    command.upgrade(alembic_cfg, "0001")
    assert {"type", "venue"} <= _columns(conn)
    _insert_old_rows(conn)

    command.upgrade(alembic_cfg, "0002")

    cols = _columns(conn)
    assert {"category", "creator_or_venue"} <= cols
    assert not ({"type", "venue"} & cols)
    rows = conn.execute(
        text("SELECT title, category, creator_or_venue FROM culture_entries")
    ).all()
    assert len(rows) == len(OLD_TO_NEW)
    for title, category, creator_or_venue in rows:
        old = title.removeprefix("title-")
        assert category == OLD_TO_NEW[old]
        assert creator_or_venue == f"venue-{old}"  # the data of the renamed column survives


def test_upgrade_keeps_the_rating_check_and_the_index(conn, alembic_cfg):
    command.upgrade(alembic_cfg, "head")

    index_names = {i["name"] for i in inspect(conn).get_indexes("culture_entries")}
    assert "ix_entries_user_date" in index_names

    conn.execute(text("INSERT INTO users (id, email, name) VALUES ('u1', 'a@example.com', 'A')"))
    with pytest.raises(IntegrityError):
        conn.execute(
            text(
                "INSERT INTO culture_entries (id, user_id, category, title, date, rating) "
                "VALUES ('x', 'u1', 'books', 'T', '2026-11-01', 6)"
            )
        )


def test_upgrade_on_an_empty_table(conn, alembic_cfg):
    command.upgrade(alembic_cfg, "head")
    assert conn.execute(text("SELECT COUNT(*) FROM culture_entries")).scalar() == 0


def test_unknown_values_are_left_alone(conn, alembic_cfg):
    command.upgrade(alembic_cfg, "0001")
    conn.execute(text("INSERT INTO users (id, email, name) VALUES ('u1', 'a@example.com', 'A')"))
    conn.execute(
        text(
            "INSERT INTO culture_entries (id, user_id, type, title, date, rating) "
            "VALUES ('e1', 'u1', 'something-else', 'T', '2026-11-01', 3)"
        )
    )
    conn.commit()
    command.upgrade(alembic_cfg, "0002")
    assert conn.execute(text("SELECT category FROM culture_entries")).scalar() == "something-else"


def test_downgrade_restores_old_columns_and_values(conn, alembic_cfg):
    command.upgrade(alembic_cfg, "head")
    conn.execute(text("INSERT INTO users (id, email, name) VALUES ('u1', 'a@example.com', 'A')"))
    new_to_old = {
        "movies": "cinema", "series": "streaming", "books": "livro", "theaters": "teatro",
        "exhibitions": "exposicao",
        # lossy on purpose: the old set had no equivalent for these three
        "concerts": "outro", "games": "outro", "others": "outro",
    }
    for i, new in enumerate(new_to_old):
        conn.execute(
            text(
                "INSERT INTO culture_entries (id, user_id, category, title, date, creator_or_venue, rating) "
                "VALUES (:id, 'u1', :c, :t, '2026-11-01', :v, 4)"
            ),
            {"id": f"e{i}", "c": new, "t": f"title-{new}", "v": f"venue-{new}"},
        )
    conn.commit()

    command.downgrade(alembic_cfg, "0001")

    assert {"type", "venue"} <= _columns(conn)
    rows = conn.execute(text("SELECT title, type, venue FROM culture_entries")).all()
    for title, old, venue in rows:
        new = title.removeprefix("title-")
        assert old == new_to_old[new]
        assert venue == f"venue-{new}"


def test_upgrade_downgrade_upgrade_roundtrip(conn, alembic_cfg):
    command.upgrade(alembic_cfg, "head")
    command.downgrade(alembic_cfg, "base")
    command.upgrade(alembic_cfg, "head")
    assert {"category", "creator_or_venue"} <= _columns(conn)


def test_models_are_in_sync_with_the_migrations(conn, alembic_cfg):
    """Same check as `alembic check`: a model change without a migration fails here."""
    command.upgrade(alembic_cfg, "head")
    context = MigrationContext.configure(conn, opts={"compare_type": True})
    assert compare_metadata(context, Base.metadata) == []
