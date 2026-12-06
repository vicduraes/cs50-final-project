import datetime as dt

import pytest

from app.models import CultureType
from app.streaks import compute_streaks

D = dt.date
TODAY = D(2026, 11, 22)


# ── Calendário ──────────────────────────────────────────────────────
def test_calendario_agrupa_por_dia_e_so_traz_o_mes_pedido(client, auth, user, other_user, add_entry):
    add_entry(user, date=D(2026, 11, 10), title="a")
    add_entry(user, date=D(2026, 11, 10), title="b")
    add_entry(user, date=D(2026, 11, 30), title="ultimo-dia")
    add_entry(user, date=D(2026, 12, 1), title="outro-mes")
    add_entry(user, date=D(2026, 10, 31), title="mes-anterior")
    add_entry(other_user, date=D(2026, 11, 10), title="de-outra-pessoa")

    r = client.get("/entries/calendar?month=2026-11", headers=auth)

    assert r.status_code == 200
    data = r.json()
    assert set(data) == {"2026-11-10", "2026-11-30"}
    assert sorted(e["title"] for e in data["2026-11-10"]) == ["a", "b"]
    assert data["2026-11-30"][0]["title"] == "ultimo-dia"


def test_calendario_mes_sem_registros_devolve_objeto_vazio(client, auth):
    assert client.get("/entries/calendar?month=2026-01", headers=auth).json() == {}


def test_calendario_fevereiro_bissexto(client, auth, user, add_entry):
    add_entry(user, date=D(2028, 2, 29), title="29")
    add_entry(user, date=D(2028, 3, 1), title="março")
    assert set(client.get("/entries/calendar?month=2028-02", headers=auth).json()) == {"2028-02-29"}


def test_calendario_nao_e_confundido_com_id(client, auth):
    # se /calendar estivesse depois de /{id}, isto viraria "registro não encontrado" (404)
    assert client.get("/entries/calendar?month=2026-11", headers=auth).status_code == 200


@pytest.mark.parametrize("month", ["2026-13", "2026-00", "2026-1", "202611", "novembro", ""])
def test_calendario_mes_invalido_retorna_422(client, auth, month):
    assert client.get(f"/entries/calendar?month={month}", headers=auth).status_code == 422


def test_calendario_sem_parametro_month_retorna_422(client, auth):
    assert client.get("/entries/calendar", headers=auth).status_code == 422


# ── Stats ───────────────────────────────────────────────────────────
def test_stats_usuario_sem_registros(client, auth):
    r = client.get(f"/stats?today={TODAY}", headers=auth).json()
    assert r["total_entries"] == 0
    assert r["average_rating"] is None
    assert (r["current_streak"], r["longest_streak"]) == (0, 0)
    assert r["by_type"] == {t.value: 0 for t in CultureType}


def test_stats_totais_por_tipo_e_media(client, auth, user, other_user, add_entry):
    add_entry(user, type=CultureType.teatro, rating=4)
    add_entry(user, type=CultureType.livro, rating=5)
    add_entry(user, type=CultureType.livro, rating=5)
    add_entry(other_user, type=CultureType.livro, rating=1)  # não pode entrar na conta

    r = client.get(f"/stats?today={TODAY}", headers=auth).json()

    assert r["total_entries"] == 3
    assert r["by_type"]["livro"] == 2 and r["by_type"]["teatro"] == 1 and r["by_type"]["cinema"] == 0
    assert r["average_rating"] == 4.67  # (4+5+5)/3 arredondado em 2 casas


def test_stats_streaks_pela_rota(client, auth, user, add_entry):
    for d in (22, 21, 20):              # sequência atual de 3 (com 2 registros no dia 22)
        add_entry(user, date=D(2026, 11, d))
    add_entry(user, date=D(2026, 11, 22))
    for d in (17, 16, 15, 14):          # sequência antiga de 4 (maior)
        add_entry(user, date=D(2026, 11, d))

    r = client.get(f"/stats?today={TODAY}", headers=auth).json()
    assert (r["current_streak"], r["longest_streak"]) == (3, 4)


def test_stats_today_invalido_retorna_422(client, auth):
    assert client.get("/stats?today=ontem", headers=auth).status_code == 422


# ── compute_streaks (função pura) ───────────────────────────────────
def test_streak_hoje_com_registro():
    assert compute_streaks([D(2026, 11, 22), D(2026, 11, 21)], TODAY) == (2, 2)


def test_streak_nao_zera_se_hoje_ainda_nao_tem_registro_mas_ontem_tem():
    assert compute_streaks([D(2026, 11, 21), D(2026, 11, 20)], TODAY) == (2, 2)


def test_streak_zera_depois_de_um_dia_inteiro_sem_registro():
    assert compute_streaks([D(2026, 11, 20), D(2026, 11, 19)], TODAY) == (0, 2)


def test_streak_ignora_datas_futuras():
    assert compute_streaks([D(2026, 11, 22), D(2026, 12, 25), D(2026, 12, 26)], TODAY) == (1, 1)


def test_streak_sem_dias():
    assert compute_streaks([], TODAY) == (0, 0)


def test_streak_dia_repetido_conta_uma_vez():
    assert compute_streaks([TODAY, TODAY, TODAY], TODAY) == (1, 1)


def test_streak_atravessa_virada_de_mes_e_de_ano():
    days = [D(2026, 12, 30), D(2026, 12, 31), D(2027, 1, 1), D(2027, 1, 2)]
    assert compute_streaks(days, D(2027, 1, 2)) == (4, 4)
