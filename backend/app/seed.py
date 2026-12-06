"""Popula o banco local com registros de exemplo (só para desenvolvimento).

Uso:
    python -m app.seed                          # cria o usuário demo + registros
    python -m app.seed --email voce@gmail.com   # põe os registros na SUA conta
    python -m app.seed --email voce@gmail.com --fresh   # apaga os registros dessa conta antes

Sem --fresh, se o usuário já tiver registros nada é alterado (evita duplicar).
Os dias de exemplo incluem uma sequência de 6 dias seguidos até hoje, para o
calendário e o streak aparecerem preenchidos.
"""
import argparse
import random
from datetime import date, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import CultureEntry, CultureType, User

T = CultureType
CATALOG = [
    (T.teatro, "A Gaivota", "SESC Pinheiros", "Atuações incríveis, final devastador."),
    (T.cinema, "Anora", "Cinemark Eldorado", "Ritmo frenético e um último ato inesquecível."),
    (T.livro, "Cem Anos de Solidão", "Edição de bolso", "Difícil largar; os nomes se repetem de propósito."),
    (T.streaming, "Fleabag", "Prime Video", None),
    (T.exposicao, "Tarsila Popular", "MASP", "As cores ao vivo são outra coisa."),
    (T.danca, "Cisne Negro Cia. de Dança", "Teatro Alfa", None),
    (T.teatro, "Hamlet", "Theatro Municipal", "Montagem enxuta e muito ousada."),
    (T.livro, "Torto Arado", "Kindle", "Li em três dias."),
    (T.cinema, "Aftersun", "Cine Belas Artes", "Chorei no carro na volta."),
    (T.streaming, "The Bear", "Disney+", "Estressante e viciante."),
    (T.outro, "Show de Gilberto Gil", "Vibra São Paulo", "Setlist perfeita."),
    (T.exposicao, "Bienal de São Paulo", "Parque Ibirapuera", None),
    (T.livro, "Grande Sertão: Veredas", "Biblioteca", "Leitura lenta, mas vale cada página."),
    (T.cinema, "Parasita", "Espaço Itaú", None),
    (T.teatro, "O Auto da Compadecida", "Teatro Procópio Ferreira", "Plateia rindo do começo ao fim."),
    (T.streaming, "Chernobyl", "Max", "Tenso do começo ao fim."),
    (T.danca, "Balé da Cidade", "Theatro Municipal", "Figurinos lindíssimos."),
    (T.outro, "Sarau da Vila", "Casa de Cultura", None),
]


def seed(
    db: Session,
    email: str,
    name: str = "Demo User",
    fresh: bool = False,
    today: date | None = None,
) -> tuple[User, int]:
    """Cria o usuário (se não existir) e os registros de exemplo.
    Devolve (usuário, quantidade de registros criados)."""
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

    rng = random.Random(42)  # sempre os mesmos dados: resultado reproduzível
    offsets = list(range(0, 6)) + sorted(rng.sample(range(7, 75), 20))  # dias atrás

    for i, offset in enumerate(offsets):
        kind, title, venue, notes = CATALOG[i % len(CATALOG)]
        db.add(
            CultureEntry(
                user_id=user.id,
                type=kind,
                title=title,
                date=today - timedelta(days=offset),
                venue=venue,
                notes=notes,
                rating=rng.choice([3, 4, 4, 5, 5]),
            )
        )
    db.commit()
    return user, len(offsets)


def main() -> None:
    parser = argparse.ArgumentParser(description="Popula o banco local com dados de exemplo.")
    parser.add_argument("--email", default="demo@culturetrack.dev")
    parser.add_argument("--name", default="Demo User")
    parser.add_argument("--fresh", action="store_true", help="apaga os registros do usuário antes")
    args = parser.parse_args()

    with SessionLocal() as db:
        user, created = seed(db, args.email, args.name, args.fresh)

    if created:
        print(f"OK: {created} registros criados para {user.email}.")
    else:
        print(f"{user.email} já tem registros; nada foi alterado (use --fresh para recriar).")


if __name__ == "__main__":
    main()
