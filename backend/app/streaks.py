"""Cálculo de sequências (streaks) de dias seguidos com pelo menos um registro."""
from datetime import date, timedelta
from typing import Iterable


def compute_streaks(days: Iterable[date], today: date) -> tuple[int, int]:
    """Devolve (sequência atual, maior sequência).

    - Dias no futuro são ignorados (um evento agendado ainda não conta).
    - A sequência atual NÃO zera enquanto o dia de hoje não acabou: se hoje ainda
      não tem registro mas ontem tem, ela continua contando a partir de ontem.
    """
    valid = {d for d in days if d <= today}
    if not valid:
        return 0, 0

    cursor = today if today in valid else today - timedelta(days=1)
    current = 0
    while cursor in valid:
        current += 1
        cursor -= timedelta(days=1)

    longest = run = 0
    previous: date | None = None
    for d in sorted(valid):
        run = run + 1 if previous is not None and d - previous == timedelta(days=1) else 1
        longest = max(longest, run)
        previous = d
    return current, longest
