# CultureTrack — Backend (FastAPI)

REST API for CultureTrack: Google sign-in (exchanges a Google ID token for an API-issued JWT), a SQLite database with Alembic migrations and, in upcoming sprints, the CRUD for cultural entries.

**Stack:** Python 3.10+ · FastAPI · SQLAlchemy 2 · Alembic · SQLite · pytest

---

## Run the API locally (shortcut)

Prerequisite: **Python 3.10 or newer** (`python3 --version`). The project uses type syntax such as `list[str]` and `str | None`, which does not exist in Python 3.8/3.9.

```bash
cd backend
make setup      # creates the .venv, installs dependencies and creates the .env
# edit backend/.env (see "Environment variables" below)
make migrate    # creates culturetrack.db with the tables
make dev        # API at http://localhost:8000
```

Interactive docs (Swagger): **http://localhost:8000/docs**

You don't need to activate the virtual environment: the `make` commands already use `.venv/bin/python`.

### Available commands

| Command | What it does |
|---|---|
| `make help` | Lists all commands |
| `make setup` | Creates the venv, installs dependencies, creates the `.env` |
| `make dev` | Starts the API with auto-reload (`PORT=9000 make dev` to change the port) |
| `make migrate` | Applies pending migrations |
| `make revision m="description"` | Generates a migration after you change `app/models.py` |
| `make downgrade` | Reverts the last migration |
| `make test` | Runs the test suite |
| `make seed email=you@gmail.com` | Adds sample entries to that account (`fresh=1` wipes its entries first) |
| `make db-reset` | Deletes the local database and recreates the tables (asks for confirmation) |

> `make` ships with Linux and macOS. On Windows, use WSL or the manual commands below.

### Without `make` (manual commands)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                 # Windows: copy .env.example .env
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

---

## Environment variables

The backend reads `backend/.env` (or a `.env` at the project root). The template is in `.env.example`.

| Variable | Required | Description |
|---|---|---|
| `GOOGLE_CLIENT_ID` | **yes** | Google OAuth Client ID. It **must be identical** to the one in `frontend/.env.local`: the API checks it against the token's `aud` claim, and if they differ the login returns 401. |
| `JWT_SECRET_KEY` | **yes** | Secret used to sign the API's JWT. Generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. |
| `DATABASE_URL` | no | Default: `sqlite:///./culturetrack.db`. In production, a PostgreSQL URL. |
| `JWT_EXPIRE_MINUTES` | no | JWT lifetime. Default: 10080 (7 days). |
| `JWT_ALGORITHM` | no | Default: `HS256`. |
| `CORS_ORIGINS` | no | Allowed origins, comma-separated. Default: `http://localhost:3000`. |

The `.env` file contains secrets and **must never be committed** (it is already in `.gitignore`). Only `.env.example` is versioned.

The frontend variables (`NEXTAUTH_*`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_API_URL`) live in `frontend/.env.local`; the backend doesn't use any of them.

---

## Testing

```bash
make test
```

The suite covers auth, the entries CRUD, isolation between users, filters, search, sorting and pagination, the calendar, stats and streaks, the seeder, the Alembic migrations (including converting old data) and a contract test that pins the routes and parameters documented here. The tests use an in-memory SQLite database and mock the Google token verification, so they never touch your `culturetrack.db` and need no internet connection.

Quick manual checks, with the API running:

```bash
curl http://localhost:8000/health
# {"status":"ok"}

curl -i -X POST http://localhost:8000/auth/callback \
  -H "Content-Type: application/json" -d '{"id_token":"invalid"}'
# HTTP 401 — invalid Google token
```

The full login flow (with a real Google token) is tested through the frontend: go to `http://localhost:3000/login` and check that your user shows up in the `users` table.

---

## API reference

All routes except `/health` and `/auth/callback` require the header `Authorization: Bearer <JWT>` (the `apiToken` returned by the login flow). Every query is scoped to the logged-in user: you can never read or change someone else's entries.

| Method | Route | Description | Success |
|---|---|---|---|
| GET | `/health` | Checks that the API is up | 200 |
| POST | `/auth/callback` | Receives the Google `id_token`, creates/updates the user and returns the API JWT | 200 |
| GET | `/entries` | Lists entries (filters, search, sorting, pagination) | 200 |
| POST | `/entries` | Creates an entry | 201 |
| GET | `/entries/{id}` | Entry detail | 200 |
| PUT | `/entries/{id}` | Replaces the whole entry (same body as POST) | 200 |
| DELETE | `/entries/{id}` | Permanently deletes the entry (hard delete) | 204 |
| GET | `/entries/calendar?month=YYYY-MM` | Entries of the month grouped by day | 200 |
| GET | `/stats` | Totals, average rating, streak and breakdown by category | 200 |

**Categories** (`category`): `movies`, `series`, `books`, `theaters`, `exhibitions`, `concerts`, `games`, `others`. They are lowercase plurals, identical in the database, the API and the frontend. There is no separate dance category: dance goes under `others`.

**Entry body** (`POST` / `PUT`):

```json
{
  "category": "theaters",
  "title": "The Seagull",            // 1–255 chars, whitespace is trimmed
  "date": "2026-11-08",              // YYYY-MM-DD
  "creator_or_venue": "SESC Pinheiros", // optional (max 255); blank becomes null
  "notes": "Great cast",             // optional (max 2000); blank becomes null
  "rating": 5                        // 1–5
}
```

**`GET /entries` query params**

| Param | Description |
|---|---|
| `category` | One of the categories above |
| `date_from`, `date_to` | `YYYY-MM-DD`, both inclusive (`date_from` cannot be after `date_to`) |
| `min_rating` | 1–5, returns entries rated **at least** this value |
| `q` | Case-insensitive "contains" search on title, creator/venue and notes (max 100 chars; `%` and `_` are matched literally) |
| `sort` | `recent` (default: newest date first) or `rating` (highest rating first, then newest) |
| `page`, `limit` | Default `1` and `20`; `limit` is at most 100 |

Response:

```json
{ "items": [ { "id": "...", "category": "books", "title": "...", "date": "2026-11-20",
               "creator_or_venue": null, "notes": null, "rating": 4, "created_at": "..." } ],
  "total": 26, "page": 1, "limit": 20 }
```

**`GET /entries/calendar?month=2026-11`** returns an object keyed by date; only days that have entries appear, and inside a day entries are ordered by creation time: `{ "2026-11-10": [ {...entry}, {...entry} ], "2026-11-30": [ {...} ] }`.

**`GET /stats`** returns:

```json
{ "total": 26, "average_rating": 4.19, "this_month": 7, "streak": 6,
  "by_category": { "movies": 4, "series": 4, "books": 4, "theaters": 4,
                   "exhibitions": 3, "concerts": 3, "games": 2, "others": 2 },
  "top_category": "movies" }
```

`by_category` always has every category (0 when empty). `average_rating` and `top_category` are `null` when the user has no entries; ties for `top_category` go to the first category in the order above. `this_month` counts the entries dated in the month of `today`. The streak is the number of consecutive days with at least one entry, ending today; it is not broken until a full day passes without entries (if today is still empty but yesterday has one, it keeps counting), and future-dated entries do not count. The optional `?today=YYYY-MM-DD` param lets the frontend send the user's local date, since the server runs in UTC.

**Errors:** `401` missing/invalid token · `404` entry not found *or belongs to another user* (deliberately the same response) · `422` invalid body or query params. Error bodies are `{ "detail": "..." }`.

### Trying it in Swagger (`/docs`)

1. Log in on the frontend, then open `http://localhost:3000/api/auth/session` and copy the `apiToken` value.
2. In `http://localhost:8000/docs`, click **Authorize**, paste the token and confirm.
3. Fill the account with sample data: `make seed email=<your-google-email>`, then try `GET /entries?q=...&sort=rating`, `/entries/calendar` and `/stats`.

---

## Migrations

Whenever you change `app/models.py`:

```bash
make revision m="add field X"   # generates the file in alembic/versions/
# review the generated file before applying it
make migrate
```

`env.py` uses `render_as_batch`, which is required because SQLite doesn't support every `ALTER TABLE` operation.

**Existing databases:** run `make migrate` after pulling. Migration `0002` renames `type` → `category` and `venue` → `creator_or_venue` and converts the stored values from the old Portuguese set to the English plurals (`cinema` → `movies`, `streaming` → `series`, `livro` → `books`, `teatro` → `theaters`, `exposicao` → `exhibitions`, `danca` and `outro` → `others`). Its `downgrade` is lossy on purpose: `concerts`, `games` and `others` all go back to `outro`, because the old set had no equivalent.

---

## Project structure

```
backend/
├── app/
│   ├── main.py          # FastAPI app, CORS and router registration
│   ├── config.py        # environment variables (pydantic-settings)
│   ├── database.py      # SQLAlchemy engine, session and Base
│   ├── models.py        # tables: users, culture_entries
│   ├── schemas.py       # Pydantic request/response models
│   ├── security.py      # API JWT creation and validation
│   ├── google.py        # Google ID token verification
│   ├── deps.py          # get_current_user (route protection)
│   ├── streaks.py       # current-streak calculation (pure function)
│   ├── seed.py          # sample data for development (make seed)
│   └── routers/
│       ├── auth.py      # POST /auth/callback
│       ├── entries.py   # CRUD + calendar
│       └── stats.py     # GET /stats
├── alembic/             # migrations (0001 initial schema, 0002 English categories)
├── tests/               # pytest
├── Makefile             # shortcuts (make dev, make test...)
├── requirements.txt
└── .env.example
```

---

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `TypeError: 'type' object is not subscriptable` | The venv was created with Python 3.8/3.9. Delete `.venv` and run `make setup` with Python 3.10+. |
| `ValidationError ... Field required` (`jwt_secret_key` or `google_client_id`) | The `.env` file is missing or incomplete. Run `make env` and fill it in. |
| `no such table: users` | You forgot to run `make migrate`. |
| `no such column: category` (or `type`) | The database is on an older migration. Run `make migrate`. |
| `ModuleNotFoundError: No module named 'app'` | You're not inside the `backend/` folder. |
| Login redirects back to `/login` with `ApiAuthFailed` | API is down, or `GOOGLE_CLIENT_ID` differs between frontend and backend. Check the `make dev` log. |
| `make: *** missing separator` | The Makefile requires a TAB (not spaces) at the start of command lines. Check that your editor didn't convert them. |
