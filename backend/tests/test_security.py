"""JWT creation/validation and the route protection that depends on it."""
import datetime as dt

import jwt
import pytest

from app.config import get_settings
from app.security import create_access_token, decode_access_token

SETTINGS = get_settings()


def _now():
    return dt.datetime.now(dt.timezone.utc)


def _token(payload, key=None, algorithm=None):
    return jwt.encode(
        payload, key or SETTINGS.jwt_secret_key, algorithm=algorithm or SETTINGS.jwt_algorithm
    )


def _valid_payload(**overrides):
    payload = {"sub": "user-1", "exp": _now() + dt.timedelta(minutes=5)}
    payload.update(overrides)
    return {k: v for k, v in payload.items() if v is not None}


# ── create / decode ─────────────────────────────────────────────────
def test_token_round_trip_returns_the_user_id():
    token, _ = create_access_token("user-123")
    assert decode_access_token(token) == "user-123"


def test_expires_in_matches_the_configuration_and_the_exp_claim():
    token, expires_in = create_access_token("u")
    assert expires_in == SETTINGS.jwt_expire_minutes * 60
    claims = jwt.decode(token, SETTINGS.jwt_secret_key, algorithms=[SETTINGS.jwt_algorithm])
    assert claims["exp"] - claims["iat"] == expires_in


def test_each_user_gets_a_token_that_identifies_only_them():
    a, _ = create_access_token("user-a")
    b, _ = create_access_token("user-b")
    assert a != b
    assert (decode_access_token(a), decode_access_token(b)) == ("user-a", "user-b")


@pytest.mark.parametrize(
    "token",
    [
        pytest.param("", id="empty"),
        pytest.param("abc", id="not-a-jwt"),
        pytest.param("a.b.c", id="three-garbage-parts"),
    ],
)
def test_garbage_is_rejected(token):
    with pytest.raises(jwt.PyJWTError):
        decode_access_token(token)


def test_expired_token_is_rejected():
    expired = _token(_valid_payload(exp=_now() - dt.timedelta(seconds=5)))
    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(expired)


@pytest.mark.parametrize("missing", ["sub", "exp"])
def test_token_without_a_required_claim_is_rejected(missing):
    payload = _valid_payload()
    del payload[missing]
    with pytest.raises(jwt.PyJWTError):
        decode_access_token(_token(payload))


def test_token_signed_with_another_secret_is_rejected():
    with pytest.raises(jwt.InvalidSignatureError):
        decode_access_token(_token(_valid_payload(), key="x" * 48))


def test_unsigned_token_is_rejected():
    unsigned = jwt.encode(_valid_payload(), key=None, algorithm="none")
    with pytest.raises(jwt.PyJWTError):
        decode_access_token(unsigned)


def test_token_signed_with_a_different_algorithm_is_rejected():
    # right secret, wrong algorithm: the allow-list must stop it
    token = _token(_valid_payload(), algorithm="HS512")
    with pytest.raises(jwt.InvalidAlgorithmError):
        decode_access_token(token)


# ── how the routes use it ───────────────────────────────────────────
def test_valid_token_opens_a_protected_route(client, auth):
    assert client.get("/entries", headers=auth).status_code == 200


def test_the_bearer_scheme_is_case_insensitive(client, user):
    token, _ = create_access_token(user.id)
    r = client.get("/entries", headers={"Authorization": f"bearer {token}"})
    assert r.status_code == 200


@pytest.mark.parametrize("header", ["Basic dXNlcjpwYXNz", "Bearer", "Token abc", "abc"])
def test_wrong_authorization_headers_return_401(client, header):
    assert client.get("/entries", headers={"Authorization": header}).status_code == 401


def test_401_follows_the_http_convention(client):
    r = client.get("/entries")
    assert r.status_code == 401
    assert r.headers["www-authenticate"] == "Bearer"
    assert r.json() == {"detail": "Missing or invalid token"}


def test_expired_token_returns_401_on_a_route(client, user):
    expired = _token(_valid_payload(sub=user.id, exp=_now() - dt.timedelta(minutes=1)))
    r = client.get("/entries", headers={"Authorization": f"Bearer {expired}"})
    assert r.status_code == 401


def test_token_of_a_deleted_user_returns_401(client, db_session, user, auth):
    assert client.get("/entries", headers=auth).status_code == 200
    db_session.delete(user)
    db_session.commit()
    assert client.get("/entries", headers=auth).status_code == 401


def test_token_for_a_user_that_never_existed_returns_401(client):
    token, _ = create_access_token("00000000-0000-0000-0000-000000000000")
    assert client.get("/stats", headers={"Authorization": f"Bearer {token}"}).status_code == 401
