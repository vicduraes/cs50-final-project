"""Guards against configuration drift between the code, .env.example and requirements."""
import re
from pathlib import Path

import pytest

from app.config import Settings

BACKEND = Path(__file__).resolve().parents[1]
ENV_EXAMPLE = (BACKEND / ".env.example").read_text(encoding="utf-8")
REQUIREMENTS = (BACKEND / "requirements.txt").read_text(encoding="utf-8")


def _env_values():
    pairs = re.findall(r"^([A-Z_]+)=(.*)$", ENV_EXAMPLE, flags=re.MULTILINE)
    return {name: value.strip() for name, value in pairs}


def test_every_required_setting_is_documented_in_env_example():
    required = [name.upper() for name, f in Settings.model_fields.items() if f.is_required()]
    assert required, "expected at least the secrets to be required"
    assert set(required) <= set(_env_values())


def test_env_example_contains_placeholders_not_real_secrets():
    for name in ("JWT_SECRET_KEY", "GOOGLE_CLIENT_ID"):
        value = _env_values()[name]
        # a real token_urlsafe(48) is 64 characters; a Google client id ends in .apps.googleusercontent.com
        assert len(value) < 40, f"{name} looks like a real secret"
        assert not value.endswith(".apps.googleusercontent.com"), f"{name} looks like a real client id"


def test_env_example_has_no_unknown_settings():
    known = {name.upper() for name in Settings.model_fields}
    assert set(_env_values()) <= known


def test_the_dependencies_the_app_imports_are_declared():
    declared = REQUIREMENTS.lower()
    for package in ("fastapi", "sqlalchemy", "alembic", "pydantic-settings", "pyjwt", "google-auth", "uvicorn"):
        assert package in declared, f"{package} is imported by the app but not in requirements.txt"


@pytest.mark.xfail(
    strict=True,
    reason=(
        ".env.example tells Railway to use `postgresql+psycopg://...`, but requirements.txt "
        "has no psycopg driver, so the API would crash at start-up in production. "
        "Fix: add `psycopg[binary]>=3.1` to requirements.txt."
    ),
)
def test_the_production_database_driver_is_installed():
    if "postgresql+psycopg" not in ENV_EXAMPLE:
        pytest.skip("production does not use PostgreSQL")
    assert re.search(r"^psycopg", REQUIREMENTS, flags=re.MULTILINE | re.IGNORECASE)
