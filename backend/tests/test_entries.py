import datetime as dt

import pytest

from app.models import CultureEntry, CultureType

D = dt.date
VALID = {
    "type": "teatro",
    "title": "A Gaivota",
    "date": "2026-11-08",
    "venue": "SESC Pinheiros",
    "notes": "Atuações incríveis",
    "rating": 5,
}


# ── Autenticação ────────────────────────────────────────────────────
@pytest.mark.parametrize(
    "method,path",
    [("get", "/entries"), ("post", "/entries"), ("get", "/entries/abc"),
     ("put", "/entries/abc"), ("delete", "/entries/abc"),
     ("get", "/entries/calendar?month=2026-11"), ("get", "/stats")],
)
def test_rotas_exigem_token(client, method, path):
    assert getattr(client, method)(path).status_code == 401


def test_token_invalido_retorna_401(client):
    r = client.get("/entries", headers={"Authorization": "Bearer lixo"})
    assert r.status_code == 401


# ── POST ────────────────────────────────────────────────────────────
def test_criar_registro(client, auth, db_session, user):
    r = client.post("/entries", json=VALID, headers=auth)
    assert r.status_code == 201
    body = r.json()
    assert body["title"] == "A Gaivota" and body["type"] == "teatro" and body["rating"] == 5
    assert body["id"] and body["created_at"]
    saved = db_session.get(CultureEntry, body["id"])
    assert saved.user_id == user.id  # o dono vem do token, nunca do corpo


def test_criar_ignora_user_id_enviado_no_corpo(client, auth, other_user, db_session, user):
    r = client.post("/entries", json={**VALID, "user_id": other_user.id}, headers=auth)
    assert db_session.get(CultureEntry, r.json()["id"]).user_id == user.id


def test_venue_e_notes_vazios_viram_null(client, auth):
    r = client.post("/entries", json={**VALID, "venue": "  ", "notes": ""}, headers=auth)
    assert r.json()["venue"] is None and r.json()["notes"] is None


def test_titulo_tem_espacos_removidos(client, auth):
    r = client.post("/entries", json={**VALID, "title": "  Anora  "}, headers=auth)
    assert r.json()["title"] == "Anora"


@pytest.mark.parametrize(
    "patch",
    [{"rating": 0}, {"rating": 6}, {"type": "balada"}, {"title": ""}, {"title": "   "},
     {"date": "08/11/2026"}, {"date": "2026-02-30"}, {"title": "x" * 256}],
)
def test_criar_com_dados_invalidos_retorna_422(client, auth, patch):
    assert client.post("/entries", json={**VALID, **patch}, headers=auth).status_code == 422


def test_criar_sem_campo_obrigatorio_retorna_422(client, auth):
    body = {k: v for k, v in VALID.items() if k != "rating"}
    assert client.post("/entries", json=body, headers=auth).status_code == 422


# ── GET /entries (lista) ────────────────────────────────────────────
def test_lista_vazia(client, auth):
    r = client.get("/entries", headers=auth)
    assert r.json() == {"items": [], "total": 0, "page": 1, "limit": 20, "pages": 0}


def test_lista_so_mostra_registros_do_usuario(client, auth, user, other_user, add_entry):
    add_entry(user, title="Meu")
    add_entry(other_user, title="De outra pessoa")
    titles = [e["title"] for e in client.get("/entries", headers=auth).json()["items"]]
    assert titles == ["Meu"]


def test_lista_ordenada_do_mais_recente_para_o_mais_antigo(client, auth, user, add_entry):
    add_entry(user, date=D(2026, 11, 1))
    add_entry(user, date=D(2026, 11, 5))
    add_entry(user, date=D(2026, 11, 3))
    dates = [e["date"] for e in client.get("/entries", headers=auth).json()["items"]]
    assert dates == ["2026-11-05", "2026-11-03", "2026-11-01"]


def test_filtro_por_tipo(client, auth, user, add_entry):
    add_entry(user, type=CultureType.livro, title="L")
    add_entry(user, type=CultureType.cinema, title="C")
    r = client.get("/entries?type=livro", headers=auth).json()
    assert [e["title"] for e in r["items"]] == ["L"] and r["total"] == 1


def test_filtro_por_nota(client, auth, user, add_entry):
    add_entry(user, rating=3, title="três")
    add_entry(user, rating=5, title="cinco")
    r = client.get("/entries?rating=5", headers=auth).json()
    assert [e["title"] for e in r["items"]] == ["cinco"]


def test_filtro_por_periodo_inclui_as_pontas(client, auth, user, add_entry):
    for d in (D(2026, 10, 31), D(2026, 11, 1), D(2026, 11, 15), D(2026, 11, 30), D(2026, 12, 1)):
        add_entry(user, date=d)
    r = client.get("/entries?date_from=2026-11-01&date_to=2026-11-30", headers=auth).json()
    assert r["total"] == 3


def test_filtros_combinados(client, auth, user, add_entry):
    add_entry(user, type=CultureType.livro, rating=5, date=D(2026, 11, 10), title="alvo")
    add_entry(user, type=CultureType.livro, rating=4, date=D(2026, 11, 10))
    add_entry(user, type=CultureType.cinema, rating=5, date=D(2026, 11, 10))
    r = client.get("/entries?type=livro&rating=5&date_from=2026-11-01", headers=auth).json()
    assert [e["title"] for e in r["items"]] == ["alvo"]


def test_periodo_invertido_retorna_422(client, auth):
    r = client.get("/entries?date_from=2026-12-01&date_to=2026-11-01", headers=auth)
    assert r.status_code == 422


@pytest.mark.parametrize("qs", ["rating=0", "rating=6", "type=balada", "page=0", "limit=0", "limit=101"])
def test_parametros_invalidos_retornam_422(client, auth, qs):
    assert client.get(f"/entries?{qs}", headers=auth).status_code == 422


def test_paginacao(client, auth, user, add_entry):
    for i in range(5):
        add_entry(user, date=D(2026, 11, 1 + i), title=f"e{i}")
    p1 = client.get("/entries?limit=2&page=1", headers=auth).json()
    p3 = client.get("/entries?limit=2&page=3", headers=auth).json()
    p9 = client.get("/entries?limit=2&page=9", headers=auth).json()
    assert (p1["total"], p1["pages"], len(p1["items"])) == (5, 3, 2)
    assert [e["title"] for e in p1["items"]] == ["e4", "e3"]
    assert [e["title"] for e in p3["items"]] == ["e0"]
    assert p9["items"] == [] and p9["total"] == 5  # página além do fim: vazia, sem erro


# ── GET /entries/{id} ───────────────────────────────────────────────
def test_detalhe(client, auth, user, add_entry):
    e = add_entry(user, title="Detalhe")
    r = client.get(f"/entries/{e.id}", headers=auth)
    assert r.status_code == 200 and r.json()["title"] == "Detalhe"


def test_detalhe_de_outro_usuario_retorna_404(client, auth, other_user, add_entry):
    e = add_entry(other_user)
    assert client.get(f"/entries/{e.id}", headers=auth).status_code == 404


def test_detalhe_inexistente_retorna_404(client, auth):
    assert client.get("/entries/nao-existe", headers=auth).status_code == 404


# ── PUT ─────────────────────────────────────────────────────────────
def test_editar_registro(client, auth, user, add_entry, db_session):
    e = add_entry(user, title="Antigo", rating=2)
    r = client.put(f"/entries/{e.id}", json={**VALID, "title": "Novo", "rating": 4}, headers=auth)
    assert r.status_code == 200
    assert r.json()["title"] == "Novo" and r.json()["rating"] == 4
    db_session.refresh(e)
    assert e.title == "Novo" and e.type == CultureType.teatro


def test_put_substitui_tudo_e_limpa_opcionais_omitidos(client, auth, user, add_entry):
    e = add_entry(user, venue="Local", notes="Nota")
    body = {k: v for k, v in VALID.items() if k not in ("venue", "notes")}
    r = client.put(f"/entries/{e.id}", json=body, headers=auth)
    assert r.json()["venue"] is None and r.json()["notes"] is None


def test_editar_nao_muda_o_dono(client, auth, user, add_entry, db_session):
    e = add_entry(user)
    client.put(f"/entries/{e.id}", json=VALID, headers=auth)
    db_session.refresh(e)
    assert e.user_id == user.id


def test_editar_registro_de_outro_usuario_retorna_404_e_nao_altera(client, auth, other_user, add_entry, db_session):
    e = add_entry(other_user, title="Original")
    assert client.put(f"/entries/{e.id}", json=VALID, headers=auth).status_code == 404
    db_session.refresh(e)
    assert e.title == "Original"


def test_editar_com_dados_invalidos_retorna_422(client, auth, user, add_entry):
    e = add_entry(user)
    assert client.put(f"/entries/{e.id}", json={**VALID, "rating": 9}, headers=auth).status_code == 422


# ── DELETE ──────────────────────────────────────────────────────────
def test_deletar_registro(client, auth, user, add_entry, db_session):
    e = add_entry(user)
    eid = e.id
    r = client.delete(f"/entries/{eid}", headers=auth)
    assert r.status_code == 204 and r.content == b""
    assert db_session.get(CultureEntry, eid) is None
    assert client.delete(f"/entries/{eid}", headers=auth).status_code == 404


def test_deletar_registro_de_outro_usuario_retorna_404_e_nao_apaga(client, auth, other_user, add_entry, db_session):
    e = add_entry(other_user)
    assert client.delete(f"/entries/{e.id}", headers=auth).status_code == 404
    assert db_session.get(CultureEntry, e.id) is not None
