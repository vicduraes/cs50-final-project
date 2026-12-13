"""english plural categories and renamed columns

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-08

- Renames culture_entries.type -> category and culture_entries.venue -> creator_or_venue.
- Converts the category values from the old Portuguese set to the English plural set.

The category column is a plain VARCHAR(20) with no CHECK constraint (non-native enum),
so only the data changes. A plain `ALTER TABLE ... RENAME COLUMN` is used (SQLite >= 3.25
and PostgreSQL) so indexes and the rating CHECK constraint are left untouched.
"""
from typing import Sequence, Union

from alembic import op

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# old (0001) value -> new (0002) value
UPGRADE_MAP = {
    "cinema": "movies",
    "streaming": "series",
    "livro": "books",
    "teatro": "theaters",
    "exposicao": "exhibitions",
    "outro": "others",
    "danca": "others",  # dance is not a category of its own: it becomes "others"
}

# new value -> old value. Lossy on purpose: concerts, games and others all map back to
# "outro" because the old set had no equivalent for them.
DOWNGRADE_MAP = {
    "movies": "cinema",
    "series": "streaming",
    "books": "livro",
    "theaters": "teatro",
    "exhibitions": "exposicao",
    "concerts": "outro",
    "games": "outro",
    "others": "outro",
}


def _convert(mapping: dict[str, str]) -> None:
    cases = " ".join(f"WHEN '{old}' THEN '{new}'" for old, new in mapping.items())
    op.execute(f"UPDATE culture_entries SET category = CASE category {cases} ELSE category END")


def upgrade() -> None:
    op.execute("ALTER TABLE culture_entries RENAME COLUMN type TO category")
    op.execute("ALTER TABLE culture_entries RENAME COLUMN venue TO creator_or_venue")
    _convert(UPGRADE_MAP)


def downgrade() -> None:
    _convert(DOWNGRADE_MAP)
    op.execute("ALTER TABLE culture_entries RENAME COLUMN creator_or_venue TO venue")
    op.execute("ALTER TABLE culture_entries RENAME COLUMN category TO type")
