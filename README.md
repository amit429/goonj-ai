<div align="center">

<img src="public/goonj-mark.svg" alt="Goonj logo" width="72" height="72" />

# Goonj

### Know what's working. Plan what's next. All with your voice.

**The voice-first social media manager for India's small and mid-sized creators.**
Talk about anything (your ideas, your numbers, your brand deals, your week) in Hindi, English or Hinglish.
Goonj sends it to the right agent and writes it all down.

[**Live demo →**](https://goonj-ai.vercel.app) &nbsp;·&nbsp; [Quick start](#-quick-start-one-command-no-keys) &nbsp;·&nbsp; [Features](#-features) &nbsp;·&nbsp; [Environment variables](#-environment-variables) &nbsp;·&nbsp; [Architecture](#-architecture)

![Next.js 16](https://img.shields.io/badge/Next.js-16-0B0B0F?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-0B0B0F?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-optional-6E56CF?logo=googlegemini&logoColor=white)
![Docker](https://img.shields.io/badge/docker%20compose%20up-no%20keys%20needed-CFF26A?logo=docker&logoColor=0B0B0F)

<br />

<img src=".github/readme/d-home.jpg" alt="Goonj home dashboard on a laptop" width="100%" />

</div>

---

## Contents

- [Why Goonj exists](#-why-goonj-exists)
- [Quick start (one command, no keys)](#-quick-start-one-command-no-keys)
- [Features](#-features)
- [How voice works](#-how-voice-works)
- [No-key mode vs live mode](#-no-key-mode-vs-live-mode)
- [Environment variables](#-environment-variables)
- [Local development](#-local-development)
- [Testing](#-testing)
- [Architecture](#-architecture)
- [Deploying (Vercel + Supabase)](#-deploying-vercel--supabase)
- [Data, privacy and honesty](#-data-privacy-and-honesty)
- [Troubleshooting](#-troubleshooting)
- [Roadmap](#-roadmap)
- [Hackathon checklist](#-hackathon-checklist)

---

## 💡 Why Goonj exists

India is the world's biggest creator market. It has **480M Instagram users**, the largest base anywhere (Statista, Oct 2025), and about **4.12M creators**, up from 0.96M in 2020 (ISB × HashFame). **Two in three live outside the metros**, and most have 1K to 100K followers. They aren't celebrities. They are **one-person businesses**.

Before a single reel is shot, a creator has to:

1. check their own numbers and guess why one reel did 10x and another flopped,
2. watch competitors and scroll Reels for what's working,
3. research the market: what brands pay, the rules, what people search,
4. turn all of it into ideas, hooks and scripts,
5. run the business: brand deals in DMs, fees in Excel, invoices, deadlines and a posting calendar.

**Every one of those steps is typed**, across five or six tools, most of them in English. But ideas arrive *out loud*: on a walk, in an auto, between shoots. And speaking is **3x faster than typing on a phone** (Stanford, 2016).

**Goonj makes voice the whole interface.** You talk the way you think, in Hinglish with self-corrections and all. Goonj cleans it up, works out what you meant, hands it to the right agent, shows you what it understood, and writes it down only when you say *haan*.

> Hackathon track: **Livelihoods & small business**. Built 27–30 November 2026.

---

## 🚀 Quick start (one command, no keys)

You need **Docker** with **Compose 2.24+**. That's all.

```bash
git clone https://github.com/amit429/goonj-ai.git
cd goonj-ai
docker compose up
```

Then open **http://localhost:3000** in **Chrome or Edge** and click **"Try the demo — no sign-up"**.

| What happens | Detail |
|---|---|
| `db` | PostgreSQL 16 starts with a persistent volume |
| `migrate` | Applies every migration and seeds the sample creator **@kabir.onthego**: 37 posts, 5 competitors, 12 brand deals and 8 calendar events. Then it exits. Safe to run again. |
| `web` | The production Next.js server on port 3000 |

- **No `.env` file and no API keys needed.** Without keys Goonj runs on bundled sample creators, the browser's built-in speech recognition and rule-based understanding. It shows a **"Key not set"** notice on Home.
- **Demo account:** `kabir@demo.goonj.app` / `goonj-demo-2026`. It holds made-up data only.
- On Compose older than 2.24, run `touch .env` first (the optional `env_file` needs 2.24+).
- To use real keys: `cp .env.example .env`, fill in what you have, then `docker compose up --build`.

---

## ✨ Features

Every feature starts with your voice. Taps are only for checking, editing and confirming.

### 🎙️ One mic, everywhere

<table>
<tr>
<td width="62%" valign="top">

- **Laptop:** hold <kbd>Space</kbd> anywhere (or tap the mic in the black bar) and talk. Release to send. Each page listens for its own kind of request: deals on Brand deals, script edits in the script editor, and so on.
- **Phone:** the big mic in the bottom bar opens a full-screen capture. Choose **Auto**, **Ask** or **Dump**. You see your words live, with dates, money and deals highlighted, and a **"Picking up"** strip shows what Goonj has noticed while you talk (posting plans, deal deadlines, series ideas).
- **Clean transcripts:** fillers are removed and spoken self-corrections are applied ("fifteenth, no, eighteenth" becomes "18th").
- **Typing always works** as a fallback, for example when there's no microphone.

</td>
<td width="38%" align="center"><img src=".github/readme/p-voice.jpg" alt="Phone voice capture" width="240" /></td>
</tr>
</table>

### 🏠 Home

Your page at a glance: followers, average reel views, engagement and saves, each with an interactive sparkline. Also a **reel views chart** (7, 30 or 90 days, with an average line and tooltips), a **best-time-to-post heatmap**, your ideas pipeline, **up next** (deal deadlines and shoots) and a **brand deals** summary. Export the period's posts as CSV.

### 💬 Ask: your analytics, by voice

Ask anything about your own page with your own conditions, for example *"October ke reels jo raat 8 baje ke baad post hue, baaki se compare karo"*. Goonj shows what it understood, answers in one line with the key number highlighted, adds a table, a chart and **the actual reels behind the answer**, and suggests follow-ups. Say *"ye har hafte track karo"* and it offers a weekly tracker, which is saved only after you confirm.

<img src=".github/readme/d-ask.jpg" alt="Ask: an analytics answer with the reels behind it" width="100%" />

### 🧠 Brain dumps and brainstorms

**Brain dumps:** ramble for a minute and Goonj splits it into **ideas, plans, to-dos, open questions and research asks**. You tick what to keep, and one yes saves it. **Brainstorms:** Goonj asks one sharp question, then offers angles grounded in your page. Keep the ones you like and turn them into ideas.

<img src=".github/readme/d-dump.jpg" alt="Brain dump review sheet" width="100%" />

### 💡 Ideas and scripts

A drag-and-drop board (**Idea → Scripting → Ready → Posted**) plus Plans, To-dos, Saved hooks and Scripts. Say *"iska script likho"* and Goonj writes a hook, timed beats, a shot list and a caption in **Hinglish, Hindi or English**. Edit it by voice: *"hook aur punchy karo"*, *"shot 3 mein close-up"*, or change several parts at once. Every version is kept.

<img src=".github/readme/d-ideas.jpg" alt="Ideas board" width="100%" />

### 🔗 Link Lab

Paste any reel, post or profile and say what you want to know. You get a **short answer**, the metrics against the creator's usual, **hook timing** from the video itself, **comment mood and themes**, what people asked for, and a **side-by-side with your own reels**. Turn it into ideas or a script in your style.

<img src=".github/readme/d-linklab.jpg" alt="Link Lab report" width="100%" />

### 🌐 Web research

Ask market questions the way you'd ask a friend, for example *"Brands 50K wale travel creators ko ek reel ka kitna dete hain?"*. Goonj plans the search, uses **Google Search grounding** and returns a brief with **every point cited**. When a question needs Instagram data (top creators, top reels in a niche), it adds a scan and tells you the cost before spending anything. Briefs can be saved and re-run monthly.

<img src=".github/readme/d-research.jpg" alt="Web research" width="100%" />

### 🤝 Brand deals: no more spreadsheets

Say what happened with a brand, for example *"Zostel ne 45K pe haan bola, draft 16 Dec"*. Goonj reads it back as a **"Goonj understood"** card. On *haan* it moves the deal, sets the fee, adds the deliverable and logs it, and **Undo** puts everything back exactly. It includes:

- **Pipeline:** a drag-and-drop board from lead to paid.
- **Table:** sortable and filterable, with CSV export.
- **Payments:** awaiting, overdue and received.
- **Invoices:** printable, with sequential numbering.
- **Contacts and rate card:** the rate card can be filled by voice.

<img src=".github/readme/d-deals.jpg" alt="Brand deals pipeline" width="100%" />

### 📅 Calendar

Week, Month and List views of **posts and shoots you plan**, **dates from your deals** (deliverables, next steps, payments due) and **reels you've already posted**. Say *"Thursday 7:30 pm Goa reel shoot"*, *"Goa series four reels Tuesday and Friday evenings"* or *"move Friday's reel to Saturday morning"*. You check it, save it, and can undo it.

<img src=".github/readme/d-calendar.jpg" alt="Calendar month view" width="100%" />

### 📱 Built for the phone

A dedicated phone layout from the mobile design. The bottom bar holds Home, Insights, the **big mic**, Calendar and Deals, and a menu sheet reaches every other section. Brain dumps become a keep-or-discard checklist, deals become cards with progress bars, and an opened deal slides up as a sheet.

<p align="center">
  <img src=".github/readme/p-home.jpg" alt="Phone home" width="200" />&nbsp;&nbsp;
  <img src=".github/readme/p-dump.jpg" alt="Phone brain dump" width="200" />&nbsp;&nbsp;
  <img src=".github/readme/p-deals.jpg" alt="Phone brand deals" width="200" />&nbsp;&nbsp;
  <img src=".github/readme/p-calendar.jpg" alt="Phone calendar" width="200" />
</p>

### 🔐 Sign-up and onboarding

Email and password with a **live password checklist** (10+ characters, a lowercase letter, a capital, a digit and a symbol), optional Google sign-in, and a one-click demo. Onboarding takes five steps: **Instagram handle → first read of your page → niche → goals and top creators to watch → voice intro**.

<img src=".github/readme/d-login.jpg" alt="Sign in" width="100%" />

### And everywhere

- **Skeleton loading** on every page, an instant progress bar and gentle page transitions (all respecting *reduce motion*).
- **Zero states** that say what to say next.
- **Diagnostics** (developers only): a log of every Gemini and HikerAPI call, with its outcome and cost.

---

## 🗣️ How voice works

```mermaid
flowchart LR
    A["🎙️ You speak<br/>(Hindi, English, Hinglish)"] --> B["Transcript<br/>Gemini audio · or browser speech"]
    B --> C["Cleanup<br/>fillers removed · self-corrections applied"]
    C --> D{"Router<br/>what did you mean?"}
    D --> E["Ask<br/>your analytics"]
    D --> F["Brain dump /<br/>Brainstorm"]
    D --> G["Ideas &<br/>scripts"]
    D --> H["Link Lab /<br/>Web research"]
    D --> I["Brand deals /<br/>Calendar"]
    E & F & G & H & I --> J["'Goonj understood'<br/>you check it"]
    J -->|"haan / Save"| K[("Saved<br/>with Undo")]
    J -->|"nahi / Discard"| L["Nothing changes"]
```

**Three rules hold everywhere:**

1. **Nothing is written without a yes.** Every change is read back first, and saving is one tap or one word. Deal and calendar changes can be undone exactly.
2. **Numbers are grounded.** Every figure on screen comes from Goonj's own data (your posts, the reel, the deal). The model words the answer but never invents a number, and Goonj says what it can't see ("reach isn't public").
3. **It works without AI.** Each agent has a rule-based path, so the whole app runs with no keys.

---

## 🔑 No-key mode vs live mode

Goonj decides what it can do from the keys it finds. It needs no code change and no rebuild flags.

| Capability | Live (key set) | No key (fallback) |
|---|---|---|
| **Speech to text** | Gemini audio transcription, any language, mixed speech | The browser's speech recognition (Chrome or Edge), Hindi locale; typing always works |
| **Understanding and writing** | Gemini in four tiers: *fast*, *smart*, *creative* (ideas and scripts) and *edit* (quick rewrites) | Rule-based routing and templates over the same data |
| **Instagram data** | HikerAPI: public profiles, reels, comments and niche scans (cached) | Bundled sample creators and niches |
| **Web research** | Gemini with Google Search grounding, cited | Labelled sample briefs |
| **Sign-in** | Email and password, Google (if configured), demo | Email and password, demo |

`GET /api/health` reports the current mode, for example `{"status":"ok","mode":"sample","speech":"browser","brain":"rules","instagram":"sample",…}`.

---

## ⚙️ Environment variables

**Every variable is optional.** Copy the template and fill in only what you have:

```bash
cp .env.example .env
```

Keys are read **on the server only** and never reach the browser. Never prefix a secret with `NEXT_PUBLIC_`.

### Database

| Variable | Default | What it does |
|---|---|---|
| `DATABASE_URL` | `postgresql://goonj:goonj@localhost:5433/goonj` | Postgres connection. Docker sets it for you. Live (Supabase): the **transaction pooler** URL, port `6543`. |
| `DIRECT_URL` | — | Live only: the Supabase **session pooler** URL (port `5432`), used by migrations. |

### Auth

| Variable | Default | What it does |
|---|---|---|
| `BETTER_AUTH_SECRET` | a dev-only secret | Signs sessions. **Set it in production:** `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | `http://localhost:3000` (Vercel: the deployment URL) | The app's public URL. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | — | Turns on "Continue with Google". Redirect URI: `<BETTER_AUTH_URL>/api/auth/callback/google`. |
| `DEMO_LOGIN_ENABLED` | `true` | Shows the one-click "Try the demo" sign-in as the sample creator. |

### AI (Gemini)

| Variable | Default | What it does |
|---|---|---|
| `GEMINI_API_KEY` | — | Turns on Gemini speech, understanding, writing and research. Get one at [aistudio.google.com/apikey](https://aistudio.google.com/apikey). |
| `GEMINI_MODEL` | `gemini-3.8-flash` | *smart* tier: analysis, answers, deal parsing. |
| `GEMINI_TRANSCRIBE_MODEL` | `gemini-3.5-flash-lite` | *fast* tier: transcription and field extraction. |
| `GEMINI_CREATIVE_MODEL` | `gemini-4-carbon` | *creative* tier: ideas, hooks and scripts. |
| `GEMINI_EDIT_MODEL` | `gemini-4-argon` | *edit* tier: quick voice rewrites ("aur punchy"). |
| `GEMINI_RESEARCH_MODEL` | `gemini-4-carbon` | Web research with Google Search grounding. |
| `RESEARCH_ENABLED` | `true` | One switch to turn web research off, for example if it gets costly. |

### Instagram data

| Variable | Default | What it does |
|---|---|---|
| `HIKERAPI_KEY` | — | Live **public** Instagram data from [HikerAPI](https://hikerapi.com): your handle, competitors, reels, comments and niche scans. Goonj never asks for an Instagram login. |

### Ops and developer tools

| Variable | Default | What it does |
|---|---|---|
| `CRON_SECRET` | — | Protects `/api/cron/research`, which Vercel Cron calls daily to re-run briefs scheduled monthly. The route refuses to run without it. `openssl rand -hex 24` |
| `DATA_MODE` | `auto` | `auto` uses live data wherever keys exist. `sample` forces the no-key path (the tests use it). `live` requires live data. |
| `DIAGNOSTICS_ENABLED` | on in dev, **off** in production and on Vercel | The developer-only call-log page (`/diagnostics`). Leave it unset on a public site. |

Vercel sets `VERCEL_ENV`, `VERCEL_URL`, `VERCEL_BRANCH_URL` and `VERCEL_PROJECT_PRODUCTION_URL` itself. Goonj uses them for its public URL and auth's trusted origins.

---

## 🛠️ Local development

**Requirements:** Node.js **22**, **pnpm 12** (`corepack enable`), and Docker (for Postgres).

```bash
pnpm install          # also generates the Prisma client
cp .env.example .env  # optional: add keys for live mode
pnpm db:up            # Postgres 16 in Docker, on port 5433
pnpm db:migrate       # apply migrations
pnpm db:seed          # demo creator, sample deals and calendar events
pnpm dev              # http://localhost:3000
```

Diagnostics (`/diagnostics`) is on by default in `pnpm dev`.

### Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Next.js dev server |
| `pnpm build` / `pnpm start` | Production build, then serve it |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Route types, then `tsc --noEmit` |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:db` | Database tests against your local Postgres |
| `pnpm test:e2e` | Playwright end-to-end tests, desktop and phone |
| `pnpm test:e2e:live` | The same tests against the live site |
| `pnpm db:up` / `pnpm db:down` | Start or stop the dev database |
| `pnpm db:migrate` | Create and apply a migration (development) |
| `pnpm db:deploy` | Apply migrations (production) |
| `pnpm db:seed` | Seed the demo account (safe to re-run) |
| `pnpm db:setup` | `migrate deploy` + `seed` (what Docker runs) |
| `pnpm db:studio` | Browse the database |
| `pnpm db:live:setup` | Migrate and seed the hosted Supabase database |

---

## 🧪 Testing

| Suite | Command | What it covers |
|---|---|---|
| **Unit** | `pnpm test` | 195 tests: parsers (deals, calendar, rates, time and money words), analytics maths, transcript cleanup, live voice pickups, password rules, sizing and grounding checks |
| **Database** | `pnpm test:db` | 42 tests: deal proposals apply in one transaction and undo exactly, invoice numbering, research and Link Lab pipelines, saves |
| **End to end** | `pnpm test:e2e` | About 70 Playwright scenarios, run on **desktop and phone**: sign-up and password rules, onboarding, every voice flow (by typing), drag and drop, tabs, charts' hover, layouts, phone sheets, no sideways scrolling |

The end-to-end tests start their **own isolated server on port 3100 in `DATA_MODE=sample`**, so a test run never spends API credits. They sign in as the demo account and clean up after themselves. Throwaway sign-up accounts (`e2e.*@example.com`) are deleted at teardown.

---

## 🏗️ Architecture

One Next.js app (UI, server actions and API routes) and one Postgres database. Every outside service sits behind its own interface with a working fallback.

```mermaid
flowchart TB
    subgraph Client["Browser: laptop and phone"]
        UI["React 19 UI<br/>Tailwind v4 · shadcn/ui · motion"]
        MIC["Voice capture<br/>MediaRecorder + Web Speech"]
    end
    subgraph App["Next.js 16 (App Router)"]
        SA["Server actions<br/>src/actions"]
        API["Route handlers<br/>/api/ask (streaming) · /api/voice/transcribe<br/>/api/deals/export · /api/export/posts<br/>/api/health · /api/cron/research · /api/auth/*"]
        CORE["Server modules<br/>src/server: router · agents · pipelines<br/>capabilities · auth · observability"]
    end
    DB[("PostgreSQL 16<br/>Prisma 7 · pg adapter")]
    GEM["Gemini<br/>speech · tiers · Search grounding"]
    HIK["HikerAPI<br/>public Instagram data"]
    UI --> SA & API
    MIC --> API
    SA & API --> CORE
    CORE --> DB
    CORE -. "optional, with fallback" .-> GEM
    CORE -. "optional, with fallback" .-> HIK
```

### Tech stack

| Layer | Choice |
|---|---|
| App | **Next.js 16** (App Router, Turbopack), **React 19**, **TypeScript** (strict) |
| UI | **Tailwind CSS v4**, shadcn/ui primitives restyled to the Goonj kit, **motion** for animation, dnd-kit for drag and drop, Geist + Noto Sans Devanagari |
| Auth | **Better Auth**: email and password, optional Google, one-click demo |
| Data | **PostgreSQL 16**, **Prisma 7** with the `pg` driver adapter, 13 migrations |
| AI | **Google Gemini** via `@google/genai`: audio transcription, structured JSON output, Google Search grounding |
| Instagram | **HikerAPI** (public data) behind a swappable provider; bundled sample provider |
| Validation | **zod** on every form, action and route; the same schemas drive Gemini's structured output |
| Tests | **Vitest** (unit and database) and **Playwright** (end to end, desktop and phone) |
| Packaging | Multi-stage **Dockerfile** (Node 22, standalone output) and **docker compose** |
| Hosting | **Vercel** (Mumbai, `bom1`) and **Supabase** Postgres |

### Project structure

```
goonj-ai/
├── docker-compose.yml        # one command: db + migrate + web, no keys needed
├── docker-compose.dev.yml    # dev database only (port 5433)
├── Dockerfile                # deps → migrator → builder → runner
├── prisma/
│   ├── schema.prisma         # 32 models
│   ├── migrations/
│   └── seed.ts               # demo creator, deals, calendar (idempotent)
├── src/
│   ├── app/
│   │   ├── (auth)/           # login, signup
│   │   ├── onboarding/       # instagram → profile → niche → goals → voice
│   │   ├── (app)/            # home, ask, ideas, calendar, deals, link-lab, research, diagnostics
│   │   │   └── **/loading.tsx  # a skeleton for every route
│   │   └── api/              # ask (streaming), voice, exports, health, cron, auth
│   ├── actions/              # server actions per area (deals, calendar, ideas, ask…)
│   ├── server/               # server-only: env, db, auth, capabilities, ai/, ask/, deals/,
│   │                         # calendar/, ideas/, linklab/, research/, instagram/, observability/
│   ├── lib/                  # shared, client-safe logic: parsers, maths, types, navigation
│   ├── components/           # UI by area, plus shell/, mobile/, motion/, skeletons/, ui/
│   └── hooks/                # use-voice-input, use-is-phone
└── tests/
    ├── unit/  db/  e2e/
```

### Data model (main tables)

| Area | Models |
|---|---|
| Accounts | `User`, `Session`, `Account`, `Verification`, `CreatorProfile` |
| Instagram | `InstagramAccount`, `Post`, `FollowerSnapshot`, `Competitor`, `ProviderCache` |
| Ask | `Thread`, `Message`, `PendingAction` (confirm-before-write), `Tracker` |
| Ideas | `Idea`, `Plan`, `Todo`, `Script`, `ScriptVersion`, `SavedHook` |
| Research | `LinkReport`, `VideoRead`, `ResearchBrief` |
| Brand deals | `Deal`, `DealMilestone`, `DealPayment`, `DealContact`, `DealEvent` (activity log), `DealProposal` (with snapshot for exact undo), `RateCard` |
| Calendar | `CalendarEvent` |
| Ops | `ApiCall` (every outside call, kept 14 days) |

---

## ☁️ Deploying (Vercel + Supabase)

The live app runs at **https://goonj-ai.vercel.app**.

1. **Create a Supabase project** (Mumbai region recommended). Copy two URLs:
   - the **transaction pooler** URL (port `6543`) for `DATABASE_URL`
   - the **session pooler** URL (port `5432`) for `DIRECT_URL`
2. **Import the repo in Vercel.** The `vercel-build` script runs `prisma generate`, then `prisma migrate deploy` (production only), then `next build`.
3. **Add environment variables** in Vercel → Settings → Environment Variables:
   - **Required:** `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`
   - **For live mode:** `GEMINI_API_KEY`, `HIKERAPI_KEY`
   - **Optional:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `CRON_SECRET` (needed for monthly research re-runs)
   - **Leave unset:** `DIAGNOSTICS_ENABLED`, so Diagnostics stays hidden
4. **Seed the demo account once:** `pnpm db:live:setup` (with the Supabase URLs in your local `.env`).
5. **Cron:** `vercel.json` schedules `/api/cron/research` daily at 03:00 UTC. It runs only when `CRON_SECRET` is set.

Every push to `main` deploys automatically.

---

## 🛡️ Data, privacy and honesty

- **Public data only, read-only.** A creator gives a handle or a profile link. There's no Instagram login and no password, and Goonj never logs in as anyone or reads private accounts.
- **HikerAPI is an unofficial third-party API.** Instagram's official API only shows the account of a user who logs in. Goonj keeps HikerAPI behind a swappable provider so it can move to Meta's official Business Discovery and Hashtag Search APIs once the app passes review. Niche scans are cached for 24 hours to keep requests down.
- **Raw audio isn't stored.** It is transcribed and discarded. Prompts and Instagram content aren't kept in the call log, only what was called, the outcome, the timing and the cost.
- **Sample data is always labelled** ("Sample data: this read is illustrative").
- Built with India's **DPDP Act** in mind: Goonj collects only what a feature needs, and it doesn't sell data.

---

## 🧰 Troubleshooting

| Problem | Fix |
|---|---|
| The mic does nothing / "Voice needs Chrome or Edge" | With no Gemini key, speech uses the browser's recognition, which needs **Chrome or Edge** and internet. Allow microphone access in the address bar, or type instead. |
| `docker compose up` complains about `.env` | Compose is older than 2.24. Run `touch .env`, or update Docker. |
| Port 5432 or 5433 already in use | The dev database uses **5433** on purpose. Stop the other Postgres, or change the port in `docker-compose.dev.yml` and `DATABASE_URL`. |
| "Key not set: running on sample data" | Expected with no keys. Add `GEMINI_API_KEY` and/or `HIKERAPI_KEY` to `.env` and restart (`docker compose up --build` for Docker). |
| A Link Lab report or research scan failed | Open **Diagnostics** (dev) and click **See the call**: you'll see the HTTP status and what the provider said. Check your HikerAPI balance there for free. |
| Sign-in loops on the live site | `BETTER_AUTH_URL` must match the URL you're using, and `BETTER_AUTH_SECRET` must be set. |

---

## 🗺️ Roadmap

**Live now:**
- Ask
- Brain dumps and brainstorms
- Ideas and scripts with voice editing
- Link Lab
- Web research
- Brand deals
- Calendar
- The phone layout
- A one-command Docker setup with no keys

**Coming soon:**

- [ ] **Insights** dashboard and a weekly written summary
- [ ] **Niche watch:** top creators, hooks and formats in your niche
- [ ] **Competitors and trackers** with alerts
- [ ] **More Indian languages:** Tamil, Telugu, Marathi, Bengali
- [ ] **Instagram login** for private insights (reach, watch time)
- [ ] **YouTube Shorts**
- [ ] **Agency workspaces** and client reports
- [ ] **Brand–creator marketplace**

---

## ✅ Hackathon checklist

| Rule | How Goonj meets it |
|---|---|
| A working prototype, one core flow end to end | Speak anything and get a written, sourced result, across Ask, brain dumps, scripts, research, deals and calendar |
| The main task is done by speaking | Every flow starts with voice; taps only confirm or edit |
| Public GitHub repo | [github.com/amit429/goonj-ai](https://github.com/amit429/goonj-ai) |
| `docker-compose.yml`, starts with one command | `docker compose up` runs the database, migrations, seed and web app |
| Main screen starts without secret keys | Sample creators, browser speech and rules; a **"Key not set"** notice on Home |
| Own code written during the hackathon | About 24,000 lines of TypeScript in `src/`, plus tests |
| Live link (bonus) | **https://goonj-ai.vercel.app**, with keys stored as Vercel secrets |

---

<div align="center">

**Know what's working. Plan what's next. All with your voice.**

Built by [Amit Pile](https://github.com/amit429) for the hackathon, November 2026.

</div>
