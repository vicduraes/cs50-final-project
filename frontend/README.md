# CultureTrack

> A mobile-first cultural diary. Log the movies, shows, books, plays, exhibitions, concerts and games you experience, rate them, and see your habits on a monthly calendar.

CultureTrack is the final project for **CS50x 2026**. It is a monorepo with a **Next.js 14** web app (`frontend/`) and a **FastAPI** REST API (`backend/`).

- **Video demo:** `TODO: add the YouTube (unlisted) URL`
- **Authors:** `TODO: names, GitHub usernames, city and country`
- **Live app:** `TODO: Vercel URL` · **API:** `TODO: Railway URL`

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Getting started](#getting-started)
5. [Categories](#categories)
6. [Data model](#data-model)
7. [API contract](#api-contract)
8. [Frontend contract](#frontend-contract)
9. [Design decisions](#design-decisions)
10. [Testing](#testing)
11. [Project status](#project-status)
12. [Challenges](#challenges)

---

## Features

- **Google sign-in.** NextAuth.js signs the user in with Google and exchanges the Google ID token for a JWT issued by our own API.
- **Journal feed.** Cards with category, title, date and star rating. Filters at the top: text search, category chips, minimum rating and sort order. The API does the filtering and paging; a "Load more" button fetches the next page.
- **New entry.** A mobile-first form with a category selector, fields that change with the category (for example "Director" for movies, "Author" for books), a date picker and a star rating.
- **Entry detail and edit.** A read-only view that switches to an edit form on the same page, and a confirmation dialog before deleting.
- **Monthly calendar (GymRats style).** Each day with an entry becomes a coloured circle with the icon of its category. Tapping a day opens a drawer (bottom sheet on mobile, side panel on desktop) with that day's entries.
- **Profile.** Photo, name and basic stats: total entries, average rating, entries this month, day streak and a breakdown by category.
- **Responsive layout.** The mobile layout is capped at 448 px. From 768 px up, the bottom navigation becomes a top bar and pages use a wider layout.

---

## Tech stack

| Layer    | Technology                                                                                     |
| -------- | ---------------------------------------------------------------------------------------------- |
| Frontend | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS 3, NextAuth.js 4, TanStack Query 5 |
| Backend  | Python 3.10+, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, PyJWT, google-auth                  |
| Database | SQLite in development, PostgreSQL in production                                                |
| Tests    | pytest + httpx (API), Vitest (frontend). Playwright for end-to-end tests is planned            |
| Hosting  | Vercel (frontend), Railway (API)                                                               |

---

## Project structure

```
.
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, router registration
│   │   ├── config.py          # environment variables (pydantic-settings)
│   │   ├── database.py        # engine, session, Base
│   │   ├── models.py          # User, CultureEntry
│   │   ├── schemas.py         # Pydantic request/response models
│   │   ├── security.py        # API JWT creation and validation
│   │   ├── google.py          # Google ID token verification
│   │   ├── deps.py            # get_current_user (route protection)
│   │   ├── streaks.py         # current-streak calculation
│   │   ├── seed.py            # sample data (make seed)
│   │   └── routers/           # auth.py, entries.py, stats.py
│   ├── alembic/               # migrations (0001 schema, 0002 English categories)
│   ├── tests/                 # pytest suite
│   └── makefile               # make setup | dev | migrate | test ...
└── frontend/
    └── src/
        ├── app/
        │   ├── page.tsx               # Home / feed
        │   ├── login/                 # Google sign-in
        │   ├── entries/new/           # New entry form
        │   ├── entries/[id]/          # Entry detail + edit + delete
        │   ├── calendar/              # Monthly calendar + day drawer
        │   └── profile/               # Profile and stats
        ├── components/
        │   ├── ui/                    # Button, Card, Input, Textarea, Badge, StarRating, ConfirmDialog
        │   ├── layout/                # AppShell, TopNav, BottomNav
        │   ├── entries/EntryForm.tsx  # Shared by "new" and "edit"
        │   ├── calendar/              # MonthCalendar, DayDrawer
        │   └── providers/             # AuthProvider, QueryProvider (React Query, 401 handling)
        ├── lib/
        │   ├── api.ts                 # API client, ApiError and the snake_case <-> camelCase mappers
        │   ├── entries-hooks.ts       # React Query hooks used by the screens
        │   ├── use-debounced-value.ts # Waits for a pause in typing (feed search)
        │   ├── category-style.ts      # Icon, colours and badge per category
        │   ├── auth.ts                # NextAuth options
        │   └── utils.ts               # cn(), date helpers
        └── types/entry.ts             # Categories, types, labels, per-category form config
                                       # (*.test.ts files sit next to the code they test)
```

---

## Getting started

### Prerequisites

- Node.js (see `frontend/.nvmrc`) and npm
- Python 3.10 or newer
- A Google Cloud OAuth client (Web application) with `http://localhost:3000/api/auth/callback/google` as an authorised redirect URI

### 1. Backend

```bash
cd backend
make setup      # creates .venv, installs dependencies, copies .env.example to .env
# edit backend/.env: set GOOGLE_CLIENT_ID and JWT_SECRET_KEY
make migrate    # creates the SQLite database (run it again after pulling new migrations)
make seed email=YOUR_GOOGLE_EMAIL   # optional: sample entries on your account
make dev        # API on http://localhost:8000 (Swagger on /docs)
```

Without `make` (for example on Windows without WSL):

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                # Windows: copy .env.example .env
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

| Variable             | Required | Notes                                                              |
| -------------------- | -------- | ------------------------------------------------------------------ |
| `GOOGLE_CLIENT_ID`   | yes      | Must be identical to the frontend one, otherwise login returns 401 |
| `JWT_SECRET_KEY`     | yes      | `python -c "import secrets; print(secrets.token_urlsafe(48))"`     |
| `DATABASE_URL`       | no       | Default `sqlite:///./culturetrack.db`                              |
| `JWT_EXPIRE_MINUTES` | no       | Default `10080` (7 days)                                           |
| `CORS_ORIGINS`       | no       | Comma-separated. Default `http://localhost:3000`                   |

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local     # then fill in the values below
npm run dev                    # http://localhost:3000
```

| Variable               | Notes                                                              |
| ---------------------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_URL`  | API base URL. Default `http://localhost:8000`                      |
| `NEXTAUTH_URL`         | `http://localhost:3000` in development                             |
| `NEXTAUTH_SECRET`      | Generate your own: `openssl rand -base64 32`. Never reuse examples |
| `GOOGLE_CLIENT_ID`     | Same value as in the backend `.env`                                |
| `GOOGLE_CLIENT_SECRET` | From the Google Cloud console                                      |

Useful scripts: `npm test`, `npm run lint`, `npm run type-check`, `npm run format`.

> **Never commit `.env` or `.env.local`.** Only the `.env.example` files are versioned.

---

## Categories

The category is a closed set of lowercase English **plural** identifiers. It is the **same string** in the database, in the API and in the frontend; there is no translation layer between them.

| Value         | Label       | Icon | Creator field label | Date field label |
| ------------- | ----------- | ---- | ------------------- | ---------------- |
| `movies`      | Movies      | 🎬   | Director            | Watched on       |
| `series`      | Series      | 📺   | Network or platform | Watched on       |
| `books`       | Books       | 📚   | Author              | Finished on      |
| `theaters`    | Theaters    | 🎭   | Company or theater  | Attended on      |
| `exhibitions` | Exhibitions | 🖼️   | Museum or venue     | Visited on       |
| `concerts`    | Concerts    | 🎵   | Artist or venue     | Attended on      |
| `games`       | Games       | 🎮   | Studio or platform  | Played on        |
| `others`      | Others      | ✨   | Creator or venue    | Experienced on   |

`series` replaces the former `streaming` value and covers anything watched episode by episode, on TV or on a streaming platform. `movies` replaces `cinema`.

**Dance is not a category of its own.** The original backend enum had `danca`; it is stored under `others`. If dance ever needs to be first-class, add `dance` to the enum on both sides and to the maps below (no migration is needed: the column is a plain `VARCHAR(20)` with no CHECK on the value).

Where the list lives in code:

- Backend: `CultureCategory` in `backend/app/models.py`
- Frontend: `ENTRY_CATEGORIES` and the maps `CATEGORY_LABELS` and `CATEGORY_FIELDS` in `frontend/src/types/entry.ts`, and `CATEGORY_STYLE` (icon, colours, badge) in `frontend/src/lib/category-style.ts`. TypeScript refuses to compile if one of the maps misses a category, and a test compares the frontend list with the backend enum.

---

## Data model

### `users`

| Column       | Type                | Notes                  |
| ------------ | ------------------- | ---------------------- |
| `id`         | `String(36)` (UUID) | Primary key            |
| `email`      | `String(255)`       | Unique, indexed        |
| `name`       | `String(255)`       |                        |
| `avatar_url` | `String(1024)`      | Nullable               |
| `created_at` | `DateTime (tz)`     | Server default `now()` |

### `culture_entries`

| Column             | Type                | Notes                                                      |
| ------------------ | ------------------- | ---------------------------------------------------------- |
| `id`               | `String(36)` (UUID) | Primary key                                                |
| `user_id`          | `String(36)`        | FK to `users.id`, `ON DELETE CASCADE`                      |
| `category`         | `Enum(String(20))`  | One of the [categories](#categories)                       |
| `title`            | `String(255)`       | Required                                                   |
| `date`             | `Date`              | Required, a plain calendar date with no time zone          |
| `creator_or_venue` | `String(255)`       | Nullable. Author, director, venue, studio or artist        |
| `notes`            | `Text`              | Nullable. Maximum 2000 characters (enforced by the schema) |
| `rating`           | `Integer`           | Required, `CHECK (rating BETWEEN 1 AND 5)`                 |
| `created_at`       | `DateTime (tz)`     | Server default `now()`                                     |

Index `ix_entries_user_date (user_id, date)` serves the feed, the calendar and the stats.

**Migrations.** `0001` created the schema with a `type` column (Portuguese values) and `venue`. Migration `0002` brings it to this contract: it renames `type` to `category` and `venue` to `creator_or_venue`, and converts the stored values (`cinema` → `movies`, `streaming` → `series`, `livro` → `books`, `teatro` → `theaters`, `exposicao` → `exhibitions`, `outro` → `others`, `danca` → `others`). Run `make migrate` after pulling. The `downgrade` is lossy on purpose: `concerts`, `games` and `others` all go back to `outro`, because the old set had no equivalent.

---

## API contract

> **Status:** every route below is implemented and tested. The backend suite includes a contract test that pins the routes, query parameters and response fields described here, and the frontend consumes them through `src/lib/api.ts` (see [Frontend contract](#frontend-contract)).

**Base URL:** `http://localhost:8000` in development. Interactive docs are served at `/docs`.

**Conventions**

- JSON in, JSON out, UTF-8. Field names are `snake_case`.
- Dates are `YYYY-MM-DD` strings with no time zone. Timestamps are ISO 8601 in UTC.
- Every `/entries` and `/stats` route requires `Authorization: Bearer <api_token>`.
- A user can only ever see and change their own entries. An entry that belongs to someone else is reported as `404`, not `403`, so ids cannot be probed.
- Errors use FastAPI's shape: `{ "detail": "message" }`, or for validation failures `422` with `{ "detail": [{ "loc": [...], "msg": "...", "type": "..." }] }`.

| Status | Meaning                                      |
| ------ | -------------------------------------------- |
| 200    | OK                                           |
| 201    | Created                                      |
| 204    | Deleted, no body                             |
| 401    | Missing, invalid or expired token            |
| 404    | Entry not found (or not owned by the caller) |
| 422    | Validation error                             |

### Shared objects

**`Entry`**

```json
{
  "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "category": "movies",
  "title": "Murder on the Orient Express",
  "date": "2026-11-08",
  "creator_or_venue": "Dir. Kenneth Branagh",
  "notes": "Gorgeous cinematography and a crisp classic mystery.",
  "rating": 4,
  "created_at": "2026-11-09T14:32:10Z"
}
```

`creator_or_venue` and `notes` are `null` when empty.

**`EntryInput`** (body of `POST` and `PUT`)

| Field              | Type    | Required | Rules                                 |
| ------------------ | ------- | -------- | ------------------------------------- |
| `category`         | string  | yes      | One of the [categories](#categories)  |
| `title`            | string  | yes      | 1 to 255 characters after trimming    |
| `date`             | string  | yes      | `YYYY-MM-DD`                          |
| `rating`           | integer | yes      | 1 to 5                                |
| `creator_or_venue` | string  | no       | Up to 255 characters, `null` allowed  |
| `notes`            | string  | no       | Up to 2000 characters, `null` allowed |

`PUT` replaces the whole entry: send every required field.

### Auth

#### `POST /auth/callback` (public)

Exchanges the Google ID token (sent by NextAuth) for an API JWT. Creates the user on first login and refreshes name and photo on later logins.

Request:

```json
{ "id_token": "<google id token>" }
```

Response `200`:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "expires_in": 604800,
  "user": {
    "id": "b5a1...",
    "email": "ada@example.com",
    "name": "Ada Lovelace",
    "avatar_url": "https://...",
    "created_at": "2026-11-20T17:29:56Z"
  }
}
```

`401` if the Google token is invalid or the e-mail is not verified.

### Entries

#### `GET /entries`

Lists the caller's entries.

| Query param  | Type    | Default  | Description                                                                                  |
| ------------ | ------- | -------- | -------------------------------------------------------------------------------------------- |
| `category`   | string  | all      | Filter by one category                                                                       |
| `date_from`  | date    | none     | Inclusive lower bound                                                                        |
| `date_to`    | date    | none     | Inclusive upper bound                                                                        |
| `min_rating` | integer | none     | Only entries with `rating >= min_rating` (1 to 5)                                            |
| `q`          | string  | none     | Case-insensitive "contains" match on title, creator or venue, and notes (max 100 characters) |
| `sort`       | string  | `recent` | `recent` (date desc, then `created_at` desc) or `rating` (rating desc, then date desc)       |
| `page`       | integer | `1`      | 1-based                                                                                      |
| `limit`      | integer | `20`     | 1 to 100                                                                                     |

Response `200`:

```json
{
  "items": [ { "...Entry" } ],
  "total": 42,
  "page": 1,
  "limit": 20
}
```

#### `POST /entries`

Body: `EntryInput`. Response `201` with the created `Entry`.

#### `GET /entries/{id}`

Response `200` with the `Entry`, or `404`.

#### `PUT /entries/{id}`

Body: `EntryInput`. Response `200` with the updated `Entry`, or `404`.

#### `DELETE /entries/{id}`

Response `204`, or `404`.

> **Decision (S2-07):** deleting is a **hard delete**: the row is removed permanently.

#### `GET /entries/calendar?month=YYYY-MM`

Entries of one month, grouped by day. Only days that have entries appear as keys. Inside a day, entries are ordered by `created_at` ascending, so the first one is the one the calendar uses for the day's icon.

```json
{
  "2026-11-08": [ { "...Entry" } ],
  "2026-11-21": [ { "...Entry" }, { "...Entry" } ]
}
```

`422` if `month` is missing or malformed. This route must be declared **before** `/entries/{id}`, or FastAPI will read `calendar` as an id.

### Stats

#### `GET /stats`

| Query param | Type | Default      | Description                                                                                       |
| ----------- | ---- | ------------ | ------------------------------------------------------------------------------------------------- |
| `today`     | date | server today | The caller's local date. Used for `this_month` and `streak`, so they respect the user's time zone |

Response `200`:

```json
{
  "total": 12,
  "average_rating": 4.25,
  "this_month": 3,
  "streak": 2,
  "by_category": {
    "movies": 4,
    "series": 1,
    "books": 3,
    "theaters": 1,
    "exhibitions": 1,
    "concerts": 1,
    "games": 1,
    "others": 0
  },
  "top_category": "movies"
}
```

- `average_rating` is `null` when there are no entries.
- `by_category` always contains **all** categories, with `0` for the empty ones.
- `streak` counts consecutive days with at least one entry, ending today. If there is no entry today, it ends yesterday, so the streak is still alive until the day is over.
- `top_category` is `null` when there are no entries. Ties go to the first category in the order of the table above.

### Meta

#### `GET /health` (public)

`{ "status": "ok" }`

---

## Frontend contract

### Types (`src/types/entry.ts`)

```ts
export const ENTRY_CATEGORIES = [
  'movies',
  'series',
  'books',
  'theaters',
  'exhibitions',
  'concerts',
  'games',
  'others',
] as const;
export type EntryCategory = (typeof ENTRY_CATEGORIES)[number];

export interface CulturalEntry {
  id: string;
  title: string;
  category: EntryCategory;
  date: string; // YYYY-MM-DD
  rating: number; // 1-5
  creatorOrVenue: string; // "" when empty
  notes: string; // "" when empty
}

export type EntryInput = Omit<CulturalEntry, 'id'>;
```

The frontend uses `camelCase` and empty strings; the API uses `snake_case` and `null`. The conversion happens in one place, the mappers at the top of `src/lib/api.ts`:

```ts
export function toApi(input: EntryInput): ApiEntryInput {
  return {
    category: input.category,
    title: input.title.trim(),
    date: input.date,
    creator_or_venue: input.creatorOrVenue.trim() || null,
    notes: input.notes.trim() || null,
    rating: input.rating,
  };
}

export function fromApi(entry: ApiEntry): CulturalEntry {
  return {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    date: entry.date,
    rating: entry.rating,
    creatorOrVenue: entry.creator_or_venue ?? '',
    notes: entry.notes ?? '',
  };
}
```

### Data layer (`src/lib/api.ts` and `src/lib/entries-hooks.ts`)

`api.ts` is the **only** file that calls `fetch`. Every function takes the API token first (`session.apiToken`) and returns `camelCase` objects. Failures are thrown as `ApiError` with the HTTP `status` (`0` means the server could not be reached) and the message from the API's `detail`.

| Function                            | Maps to API                       |
| ----------------------------------- | --------------------------------- |
| `listEntries(token, filters, page)` | `GET /entries`                    |
| `getEntry(token, id)`               | `GET /entries/{id}`               |
| `createEntry(token, input)`         | `POST /entries`                   |
| `updateEntry(token, id, input)`     | `PUT /entries/{id}`               |
| `deleteEntry(token, id)`            | `DELETE /entries/{id}`            |
| `getCalendar(token, month)`         | `GET /entries/calendar?month=...` |
| `getStats(token, today)`            | `GET /stats?today=...`            |

The screens never call these directly; they use the React Query hooks in `entries-hooks.ts`: `useEntriesFeed(filters)` (an infinite query: server-side filters plus "Load more"), `useEntry(id)`, `useCalendar(month)`, `useStats(today)`, `useCreateEntry()`, `useUpdateEntry(id)` and `useDeleteEntry(id)`. Queries stay idle until the session token is available. The feed keeps showing the previous results while a new search loads.

`today` is the user's **local** date (`todayISO()`), so "this month" and the streak follow the user's time zone even though the server runs in UTC.

### Authentication

NextAuth.js handles the Google sign-in. In its `jwt` callback it calls `POST /auth/callback` with the Google ID token and stores the API token in the NextAuth session.

```ts
// available through useSession()
session.apiToken?: string                     // send as "Authorization: Bearer <apiToken>"
session.error?: "ApiAuthFailed" | "TokenExpired"
session.user: { id?: string; name?: string | null; email?: string | null; image?: string | null }
```

`src/middleware.ts` redirects every route except `/login` and the NextAuth routes to `/login` when there is no session. `QueryProvider` signs the user out and sends them to `/login` when `session.error` is set, and also when any request comes back `401` (an expired or invalid API token).

### Routes

| Path            | Screen                        | Notes                                          |
| --------------- | ----------------------------- | ---------------------------------------------- |
| `/login`        | Sign in with Google           | Public                                         |
| `/`             | Journal feed                  | Search, category chips, minimum rating, sort   |
| `/entries/new`  | New entry                     | Optional `?date=YYYY-MM-DD` pre-fills the date |
| `/entries/[id]` | Entry detail, edit and delete | Edit mode replaces the view on the same page   |
| `/calendar`     | Monthly calendar              | Click a day to open the drawer                 |
| `/profile`      | Profile and stats             | Sign out                                       |

### React Query

| Query key                 | Request                           | Invalidated by         |
| ------------------------- | --------------------------------- | ---------------------- |
| `["entries", filters]`    | `GET /entries?...` (infinite)     | create, update, delete |
| `["entry", id]`           | `GET /entries/{id}`               | update, delete         |
| `["calendar", "YYYY-MM"]` | `GET /entries/calendar?month=...` | create, update, delete |
| `["stats", "YYYY-MM-DD"]` | `GET /stats?today=...`            | create, update, delete |

All four are invalidated after every mutation, so the feed, calendar and profile never disagree. After a delete, the deleted entry's own query is skipped, because refetching it would answer `404`.

### Layout

`AppShell` wraps every authenticated page. `size="wide"` (feed, calendar, profile) is `max-w-md` on mobile, `max-w-3xl` from 768 px and `max-w-6xl` from 1024 px. `size="narrow"` (forms and detail) is `max-w-md` on mobile and `max-w-xl` from 768 px. The bottom navigation is shown below 768 px and the top navigation from 768 px up.

---

## Design decisions

- **Monorepo.** The frontend and backend change together (one feature usually touches both), and a single repository keeps the contract in one place.
- **Two tokens, one login.** The browser never sees a Google token after sign-in. NextAuth keeps the session; the API issues its own short, signed JWT. The API therefore does not depend on NextAuth internals and can be tested with plain bearer tokens.
- **One shared category list.** The category is a lowercase English plural identifier everywhere. Labels, icons, colours and form text are configuration keyed by that identifier, so adding a category is a data change rather than new logic.
- **Config-driven dynamic form.** `CATEGORY_FIELDS` holds the labels and placeholders for each category, and `EntryForm` is used unchanged by both "new" and "edit".
- **One API client.** Screens use hooks from `entries-hooks.ts`, which call `api.ts`; nothing else touches `fetch`. The `snake_case` / `camelCase` conversion lives only there. (The UI was first built on a local `localStorage` data layer with the same shapes, so it could be finished before the API existed.)
- **Dates as plain strings.** A cultural entry happens on a calendar day, not at an instant. Storing `YYYY-MM-DD` avoids the classic off-by-one-day bug when a UTC midnight is shown in a western time zone.
- **Mobile first, then widen.** Components are designed for a 375 px screen. Wider layouts add columns and move the navigation; they do not redesign the screens.
- **Accessible by default.** Star ratings are a `radiogroup`, category chips use `aria-pressed`, dialogs have `role` and focus handling, and the calendar days have descriptive labels.

---

## Testing

```bash
# Backend
cd backend && make test      # pytest, in-memory SQLite, Google verification mocked

# Frontend
cd frontend
npm test                     # Vitest
npm run lint
npm run type-check
```

- **Backend:** authentication, the entries CRUD, isolation between users, filters, search, sorting and pagination, the calendar, stats and streaks, the seeder, the Alembic migrations (including converting old data) and a contract test that pins the routes, parameters and fields documented above.
- **Frontend:** the mappers, the API client (with `fetch` mocked: bearer header, error handling, query strings), a check that every category has a label, form text and style, the date helpers (run in a UTC-3 time zone, where the off-by-one-day bugs show up), and a test that compares the frontend category list and length limits with the backend source.

Planned: Playwright end-to-end test for the main flow (sign in, create an entry, see it in the calendar).

---

## Project status

| Area                                              | Status   |
| ------------------------------------------------- | -------- |
| Setup, deploy skeleton, schema, Google login      | Done     |
| Design system, wireframes                         | Done     |
| Feed, new entry, detail/edit, profile, calendar   | Done     |
| `/entries`, `/entries/calendar`, `/stats` API     | Done     |
| Front ↔ API integration with React Query          | Done     |
| pytest for the API (routes, migrations, contract) | Done     |
| Vitest for the frontend                           | Done     |
| Playwright end-to-end tests                       | To do    |
| Share button (Web Share API)                      | Optional |

---

## Challenges

`TODO: write about what was hard (Google token exchange, time zones and dates, keeping the two sides of the contract aligned, ...). CS50 asks for this section in the README.`
