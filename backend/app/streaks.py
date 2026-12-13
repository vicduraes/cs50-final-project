"""Day-streak calculation: consecutive days with at least one entry."""
from datetime import date, timedelta
from typing import Iterable


def current_streak(days: Iterable[date], today: date) -> int:
    """Number of consecutive days with an entry, ending today.

    - Days in the future are ignored (a scheduled event does not count yet).
    - The streak is not broken until the day is over: if today has no entry yet but
      yesterday has one, it keeps counting from yesterday.
    """
    valid = {d for d in days if d <= today}
    cursor = today if today in valid else today - timedelta(days=1)
    streak = 0
    while cursor in valid:
        streak += 1
        cursor -= timedelta(days=1)
    return streak
