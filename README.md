# Goonj — Say it. Goonj writes it.

A voice-first research and writing partner for Instagram creators in India.
Creators **speak** — in Hindi, English or Hinglish — and Goonj answers in clean
writing: analytics on their own page, niche and market research, and brain
dumps turned into ideas, plans and scripts. Every number comes with the posts
behind it.

> Hackathon track: **Livelihoods and small business**. India has 4M+ creators
> running one-person media businesses; nearly all the research and writing
> around each post is still typed, tapped and searched by hand.

---

## Run it (one command, no keys)

```bash
git clone https://github.com/amit429/goonj-ai.git
cd goonj-ai
docker compose up
```

Open **http://localhost:3000** in Chrome and click **"Try the demo"**.

- Needs Docker Compose **2.24+** (for the optional `.env`). On older versions run `touch .env` first.
- No `.env` and no API keys are needed. Without keys Goonj runs on bundled
  sample creator accounts and the browser's built-in speech recognition, and
  shows a **"Key not set"** badge wherever a live service would be used.
- Demo account: `kabir@demo.goonj.app` / `goonj-demo-2026` (sample data only).

### Live mode

Copy `.env.example` to `.env`, add keys, and rebuild:

```bash
cp .env.example .env   # add GEMINI_API_KEY and/or HIKERAPI_KEY
docker compose up --build
```

| Key | Switches on | Without it |
|---|---|---|
| `GEMINI_API_KEY` | Gemini speech-to-text and cleanup, request routing, answers, writing, Google-Search-grounded research | Browser speech, rule-based routing, templates, sample research briefs |
| `HIKERAPI_KEY` | Live public Instagram data: your handle, competitors, niche, hashtags | Bundled sample accounts and niche data |
| `GOOGLE_CLIENT_ID` / `_SECRET` | "Continue with Google" | Email + password and demo sign-in |
| `IG_APP_ID` / `_SECRET` / `IG_REDIRECT_URI` | Instagram Login for private insights (live link only) | Connect button hidden |

Every variable is documented in [`.env.example`](.env.example). Keys are only
read on the server and are never sent to the browser.

---

## Develop locally

```bash
pnpm install
pnpm db:up          # Postgres 16 in Docker on port 5433
pnpm db:migrate     # apply migrations
pnpm db:seed        # demo account + sample data
pnpm dev            # http://localhost:3000
```

| Script | What it does |
|---|---|
| `pnpm typecheck` | Route types + TypeScript |
| `pnpm lint` | ESLint |
| `pnpm exec playwright test` | End-to-end tests (desktop + phone) |
| `pnpm db:studio` | Browse the database |
| `pnpm db:live:setup` | Migrate + seed the hosted (Supabase) database |

## Architecture

One Next.js app (UI + API) and one Postgres database. Every outside service sits
behind an interface with a working fallback, so the same build runs on Vercel
with keys and in Docker with none.

```
Browser ──► Next.js 16 (App Router)
             ├─ src/app            pages + route handlers (/api/*)
             ├─ src/actions        server actions (auth, …)
             ├─ src/server         server-only: env, db, auth, session, capabilities
             ├─ src/components     UI (shadcn/ui primitives restyled to the Goonj kit)
             └─ src/lib            shared, client-safe helpers
                  │
                  ├─► PostgreSQL (Prisma 7) — local in Docker, Supabase when hosted
                  ├─► Gemini              — speech, routing, answers, research   (optional)
                  └─► HikerAPI            — public Instagram data                 (optional)
```

| Layer | Choice |
|---|---|
| App | Next.js 16, React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui, Geist + Noto Sans Devanagari |
| Auth | Better Auth (email + password, optional Google, one-click demo) |
| Data | PostgreSQL 16, Prisma 7 with the `pg` driver adapter |
| Validation | zod on every form, action and route |
| Tests | Playwright end-to-end |
| Packaging | Multi-stage Dockerfile (Node 22, standalone output), docker compose |
| Hosting | Vercel + Supabase Postgres (Mumbai) |

## Data sources and honesty

Public Instagram data comes through **HikerAPI**, an unofficial third-party API,
because Instagram's official API only shows the account of a user who logs in.
Goonj reads public data only, never logs in as anyone, and keeps HikerAPI behind
a swappable provider so it can move to Meta's official Business Discovery and
Hashtag Search APIs once the app passes review.

## Status

Built for the hackathon (27–30 Nov 2026). Shipped so far: sign-up, sign-in and
demo login; the workspace shell. Pages marked **Soon** in the sidebar are being
built one at a time.
