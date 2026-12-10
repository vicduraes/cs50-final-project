import datetime as dt

from app.streaks import current_streak

D = dt.date
TODAY = D(2026, 11, 22)


def test_today_with_an_entry():
    assert current_streak([D(2026, 11, 22), D(2026, 11, 21)], TODAY) == 2


def test_not_broken_if_today_is_empty_but_yesterday_has_an_entry():
    assert current_streak([D(2026, 11, 21), D(2026, 11, 20)], TODAY) == 2


def test_broken_after_a_full_day_without_entries():
    assert current_streak([D(2026, 11, 20), D(2026, 11, 19)], TODAY) == 0


def test_future_dates_are_ignored():
    assert current_streak([D(2026, 11, 22), D(2026, 12, 25), D(2026, 12, 26)], TODAY) == 1


def test_no_days():
    assert current_streak([], TODAY) == 0


def test_repeated_day_counts_once():
    assert current_streak([TODAY, TODAY, TODAY], TODAY) == 1


def test_only_future_days():
    assert current_streak([D(2026, 12, 25)], TODAY) == 0


def test_crosses_month_and_year_boundaries():
    days = [D(2026, 12, 30), D(2026, 12, 31), D(2027, 1, 1), D(2027, 1, 2)]
    assert current_streak(days, D(2027, 1, 2)) == 4


def test_a_gap_ends_the_run():
    assert current_streak([D(2026, 11, 22), D(2026, 11, 20), D(2026, 11, 19)], TODAY) == 1
