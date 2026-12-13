from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.config import get_settings


def verify_google_token(token: str) -> dict:
    """Validate a Google ID token (signature, expiry and audience = our GOOGLE_CLIENT_ID).
    Returns the claims; raises ValueError if the token is invalid.
    Kept in its own module so tests can mock it easily."""
    return google_id_token.verify_oauth2_token(
        token, google_requests.Request(), get_settings().google_client_id
    )
