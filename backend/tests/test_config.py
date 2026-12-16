"""Settings: required secrets fail fast and CORS origins are parsed safely."""
import pytest
from pydantic import ValidationError

from app.config import Settings, get_settings

ENV_VARS = [
    "JWT_SECRET_KEY", "GOOGLE_CLIENT_ID", "CORS_ORIGINS", "JWT_ALGORITHM",
    "JWT_EXPIRE_MINUTES", "GOOGLE_CLIENT_SECRET",
]


def build(monkeypatch, **kwargs):
    """Settings from explicit values only: ignores the real environment and any .env file."""
    for name in ENV_VARS:
        monkeypatch.delenv(name, raising=False)
    return Settings(_env_file=None, jwt_secret_key="s" * 40, google_client_id="client", **kwargs)


def test_the_app_refuses_to_start_without_the_required_secrets(monkeypatch):
    for name in ENV_VARS:
        monkeypatch.delenv(name, raising=False)
    with pytest.raises(ValidationError) as error:
        Settings(_env_file=None)
    missing = {e["loc"][0] for e in error.value.errors()}
    assert {"jwt_secret_key", "google_client_id"} <= missing


def test_defaults(monkeypatch):
    s = build(monkeypatch)
    assert s.jwt_algorithm == "HS256"
    assert s.jwt_expire_minutes == 60 * 24 * 7
    assert s.google_client_secret == ""
    assert s.cors_origins_list == ["http://localhost:3000"]


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("http://a.com", ["http://a.com"]),
        (" http://a.com , http://b.com ", ["http://a.com", "http://b.com"]),
        ("http://a.com,,http://b.com,", ["http://a.com", "http://b.com"]),
        ("", []),
        (" , ", []),
    ],
)
def test_cors_origins_are_split_and_cleaned(monkeypatch, raw, expected):
    assert build(monkeypatch, cors_origins=raw).cors_origins_list == expected


def test_unknown_variables_are_ignored(monkeypatch):
    # the frontend variables live in the same repo and must not break the API
    monkeypatch.setenv("NEXTAUTH_SECRET", "whatever")
    monkeypatch.setenv("NEXT_PUBLIC_API_URL", "http://localhost:8000")
    build(monkeypatch)


def test_get_settings_is_cached():
    assert get_settings() is get_settings()
