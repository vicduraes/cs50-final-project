# CultureTrack

#### Video Demo: https://youtu.be/_Y6r3mbekqs 

#### Description:

**CultureTrack** is a mobile-first cultural journal web application designed to help users log, organize, reflect on, and revisit their cultural experiences—including movies, books, theater plays, art exhibitions, and live concerts. Built as a final project for Harvard's CS50x, CultureTrack replaces scattered notes, spreadsheets, and generic media trackers with a focused, editorial-style personal diary that emphasizes personal reflection, qualitative ratings, and chronological habits.

The project is architected as a decoupled full-stack monorepo pairing a **Next.js 14 (App Router)** client with a **FastAPI** RESTful back-end, backed by **SQLAlchemy**, **Alembic** schema migrations, **TanStack React Query**, and **Google OAuth 2.0** authentication.

---

## Core Features

- **Google OAuth 2.0 Authentication & Route Protection:** Seamless sign-in via Google using NextAuth.js on the front-end and cryptographic Google ID token verification paired with signed HS256 JWT bearer tokens on the FastAPI back-end. Unauthenticated requests are automatically intercepted and redirected to `/login` by Next.js Middleware.
- **Chronological Journal Feed & Live Filtering:** Browse all logged cultural experiences sorted by recency or highest rating, filter dynamically by category (`movie`, `book`, `theater`, `exhibition`, `concert`, `series`, `games`, and `others`), and search across titles, creators/venues, and personal notes using a debounced search input.
- **Full CRUD Cultural Logging:** Create, inspect, edit, and delete cultural entries featuring category badges, completion dates, 1-to-5 star ratings, creator or venue metadata, and multi-paragraph personal notes.
- **Interactive Monthly Calendar:** Explore cultural activity across a monthly calendar grid where active days display category indicators and open a day-specific drawer (`DayDrawer`) listing every experience logged on that date.
- **Personal Statistics & Activity Streaks:** Track total logged entries, average ratings, per-category counts, and consecutive logging streaks directly from the user profile screen.

---

## Architecture & Tech Stack

CultureTrack follows a clean client-server separation across two top-level directories (`backend/` and `frontend/`):

### Front-end (`/frontend`)

- **Framework:** Next.js 14.2 (App Router), React 18, and TypeScript.
- **Styling & Design System:** Tailwind CSS configured with custom warm-paper editorial color tokens (`paper`, `ink`, `brand`, `accent`) and paired typography (`Plus Jakarta Sans` for UI legibility and `Lora` for editorial headings).
- **State & Caching:** TanStack React Query (`QueryProvider`) for server-state caching, mutations, and automatic query invalidation, alongside NextAuth.js (`AuthProvider`) for session persistence.
- **Testing:** Vitest and React Testing Library validating API client serialization, contract alignment, category mappings, and utility functions.

### Back-end (`/backend`)

- **Framework:** FastAPI (Python) with Pydantic v2 schemas for strict payload validation and automatic OpenAPI documentation.
- **Database & Migrations:** SQLAlchemy ORM with SQLite for local development and Alembic versioned migrations (`0001_initial_schema.py` and `0002_english_categories.py`).
- **Security & Isolation:** Google ID token verification (`google-auth`) exchanged for API-scoped JWT bearer tokens (`python-jose`), enforcing strict per-user ownership checks on every query and mutation.
- **Testing:** Comprehensive Pytest suite verifying authentication flows, CRUD authorization boundaries, calendar aggregations, statistics, streak calculations, migrations, seed idempotency, and front-end/back-end API contracts.

---

## Design Decisions

1. **Mobile-First Editorial Aesthetic:** Because cultural reflections are most vivid right after leaving a theater, concert, or museum, the interface is structured around a focused mobile viewport (`max-w-md`) inside `AppShell` with a persistent bottom navigation bar (`BottomNav`) and low-glare warm-paper surfaces (`#FAF8F5`).
2. **Two-Step Token Exchange:** Rather than trusting client-side session state directly, NextAuth captures the Google `id_token` during OAuth login and exchanges it with FastAPI's `POST /auth/callback` endpoint. The back-end independently verifies the token against Google's public certificates before issuing its own stateless JWT bearer token.
3. **Deterministic Streak Calculation:** Rather than storing mutable streak counters that risk drifting out of sync when historical entries are backdated, edited, or deleted, `app/streaks.py` computes current and longest streaks deterministically from ordered unique entry dates.
4. **Contract-Driven Testing Across Stacks:** Both repositories include explicit contract tests (`backend/tests/test_contract.py` and `frontend/src/types/contract.test.ts`) to guarantee that category enums, date formats, and JSON response shapes remain synchronized across Python and TypeScript.

---

- `makefile`: Developer shortcuts for running migrations, seeding, starting Uvicorn, and executing `pytest`.
---

## Local Setup & Running the Application

### Prerequisites

- **Node.js** 20+
- **Python** 3.11+
- A **Google Cloud OAuth 2.0 Client ID** configured with `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI.

### 1. Back-end Setup

```bash
cd backend
pip install -r requirements.txt
make // developer shortcuts for running migrations, seeding, starting Uvicorn etc. Use `make help` to list available commands
```

Run the back-end test suite:

```bash
pytest -v
```

### 2. Front-end Setup

```bash
cd frontend
npm install
cp .env.example .env.local
# Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, NEXTAUTH_SECRET, and NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

Run the front-end test suite:

```bash
npx vitest run
```

Open `https://cs50-final-project-three.vercel.app/` in your browser to sign in with Google and start logging your cultural journal.

Developed by **Rúvila Avelino** (ruvila - Github and ruvism - edX Account) and **Victória Durães** (vicduraes - Github and edX Account).
