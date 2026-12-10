"""Fill the local database with sample entries (development only).

Usage:
    python -m app.seed                                  # create the demo user + entries
    python -m app.seed --email you@gmail.com            # put the entries on YOUR account
    python -m app.seed --email you@gmail.com --fresh    # delete that account's entries first

Without --fresh, if the user already has entries nothing is changed (no duplicates).
The sample days include a 6-day streak ending today, so the calendar and the streak
show up filled in.
"""
import argparse
import random
from datetime import date, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import CultureCategory, CultureEntry, User

C = CultureCategory
# (category, title, creator_or_venue, notes). The first 8 cover every category.
CATALOG = [
    (C.movies, "Anora", "Cinemark Eldorado", "Frantic pace and an unforgettable final act."),
    (C.series, "Fleabag", "Prime Video", None),
    (C.books, "Cem Anos de Solidão", "Paperback edition", "Hard to put down; the names repeat on purpose."),
    (C.theaters, "A Gaivota", "SESC Pinheiros", "Great performances and a devastating ending."),
    (C.exhibitions, "Tarsila Popular", "MASP", "Seeing the colors in person is something else."),
    (C.concerts, "Gilberto Gil Live", "Vibra São Paulo", "Perfect setlist."),
    (C.games, "Hades", "Nintendo Switch", "One more run turned into five."),
    (C.others, "Cisne Negro Cia. de Dança", "Teatro Alfa", "A dance performance, gorgeous lighting."),
    (C.theaters, "Hamlet", "Theatro Municipal", "Lean, bold staging."),
    (C.books, "Torto Arado", "Kindle", "Read it in three days."),
    (C.movies, "Aftersun", "Cine Belas Artes", "Cried in the car on the way home."),
    (C.series, "The Bear", "Disney+", "Stressful and addictive."),
    (C.exhibitions, "Bienal de São Paulo", "Parque Ibirapuera", None),
    (C.books, "Grande Sertão: Veredas", "Library", "Slow reading, but worth every page."),
    (C.movies, "Parasite", "Espaço Itaú", None),
    (C.games, "Celeste", "PC", "Hard, kind and beautifully scored."),
    (C.theaters, "O Auto da Compadecida", "Teatro Procópio Ferreira", "The audience was laughing from start to finish."),
    (C.series, "Chernobyl", "Max", "Tense from start to finish."),
    (C.others, "Sarau da Vila", "Casa de Cultura", None),
    (C.concerts, "Primavera Sound", "Autódromo de Interlagos", "Electric crowd energy."),
]


def seed(
    db: Session,
    email: str,
    name: str = "Demo User",
    fresh: bool = False,
    today: date | None = None,
) -> tuple[User, int]:
    """Create the user (if missing) and the sample entries.
    Returns (user, number of entries created)."""
    today = today or date.today()

    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(email=email, name=name)
        db.add(user)
        db.flush()
    elif fresh:
        db.execute(delete(CultureEntry).where(CultureEntry.user_id == user.id))

    already = db.scalar(
        select(func.count()).select_from(CultureEntry).where(CultureEntry.user_id == user.id)
    )
    if already:
        db.commit()
        return user, 0

    rng = random.Random(42)  # always the same data: reproducible results
    offsets = list(range(0, 6)) + sorted(rng.sample(range(7, 75), 20))  # days ago

    for i, offset in enumerate(offsets):
        category, title, creator_or_venue, notes = CATALOG[i % len(CATALOG)]
        db.add(
            CultureEntry(
                user_id=user.id,
                category=category,
                title=title,
                date=today - timedelta(days=offset),
                creator_or_venue=creator_or_venue,
                notes=notes,
                rating=rng.choice([3, 4, 4, 5, 5]),
            )
        )
    db.commit()
    return user, len(offsets)


def main() -> None:
    parser = argparse.ArgumentParser(description="Fill the local database with sample data.")
    parser.add_argument("--email", default="demo@culturetrack.dev")
    parser.add_argument("--name", default="Demo User")
    parser.add_argument("--fresh", action="store_true", help="delete the user's entries first")
    args = parser.parse_args()

    with SessionLocal() as db:
        user, created = seed(db, args.email, args.name, args.fresh)

    if created:
        print(f"OK: {created} entries created for {user.email}.")
    else:
        print(f"{user.email} already has entries; nothing changed (use --fresh to recreate).")


if __name__ == "__main__":
    main()
