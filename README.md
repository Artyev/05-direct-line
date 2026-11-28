# Direct Line

Evidence-based job applications for IT juniors in Slovakia (DTIT Hackathon 2026, Challenge 5 "Make It Disappear").

This repository contains **JobBoard** — a simulated job portal used to demonstrate how Direct Line sends
applications — and the **Direct Line** candidate app (onboarding, experience, and later jobs/resume).

| Path | What |
|---|---|
| `web/` | Next.js 16 app (TypeScript, Tailwind, built-in `node:sqlite`). JobBoard lives at `/board`, its API at `/api/board/*`. Direct Line lives at `/onboarding` and `/(app)/*`. |
| `data/board_offers.json.gz` | Seed data: 1 018 IT job offers in Slovakia with verified skills and reality-check flags. |

## Run

Requires **Node.js ≥ 22.13** (built-in `node:sqlite`; `.nvmrc` pins 22).

```bash
cd web
npm install
cp .env.example .env.local   # optional for JobBoard; Perun keys needed for Direct Line LLM features
npm run dev        # http://localhost:3000/onboarding (Direct Line) or /board (JobBoard)
```

On first request the app creates `data/directline.db` (git-ignored) from the seed file. The offers table is
reloaded automatically when the seed file changes; simulated applications are kept.
All environment variables are listed and explained in `web/.env.example` (`BOARD_API_KEY` protects the API; `DL_DB_PATH`, `DL_SEED_PATH` override file locations).

```bash
npm test           # unit tests (Vitest): application validation, skill keys, matching, gaps, profile validators, source labels
npm run lint       # ESLint
npm run build      # type check + production build
```

## Code map (`web/src`)

| File | Responsibility |
|---|---|
| `lib/db.ts` | SQLite connection, schema, seeding from `data/board_offers.json.gz` (clear error if the file is missing) |
| `lib/board.ts` | Queries: offers list/filter/detail, store and read simulated applications |
| `lib/application-input.ts` | Application type, validation rules, API body parsing — pure, unit-tested |
| `lib/skills.ts` | Skill identity: canonical keys, aliases, IMPLIES graph — pure, unit-tested |
| `lib/profile.ts` | The single candidate profile + skills + projects: types, DB access, async render wrappers |
| `lib/profile-input.ts` | Validators for profile, prefs, skills, projects, manual skills, skill decisions — pure, unit-tested |
| `lib/demo-profile.ts` | SIMULATED demo candidate (Alex Kovac) loaded on demand via `loadDemoProfile()` |
| `lib/families.ts` | Human labels for role families — pure, unit-tested |
| `lib/source-label.ts` | Formats a skill's source into a short label — pure, unit-tested |
| `lib/matching.ts` | Pure scoring engine: requirement matching, weighted score, summary, `fullMatch` — unit-tested |
| `lib/gaps.ts` | Pure skill-gap analysis: demand, new full matches, average score gain — unit-tested |
| `lib/jobs.ts` | Offer search over the profile: SQL filtering by prefs + UI filters, scoring via `matching.ts` |
| `components/nav.ts` | Single source of truth for the sidebar navigation |
| `components/icons.tsx` | Inline SVG icons (stroke 1.5, currentColor) |
| `components/ui/*` | Shared primitives: Button/LinkButton, Card, StatusBadge, PageHeader, Breadcrumb, EmptyState |
| `app/(app)/*` | Direct Line shell (sidebar + top bar) and pages: `/experience` |
| `app/onboarding/*` | Onboarding: 3 tabbed steps (Sources, Verify experience, Search preferences) |
| `app/board/*` | Portal pages: list, offer, apply form (Server Action), confirmation; `loading`, `error`, `not-found` states |
| `app/api/board/applications/route.ts` | Mock partner API used by Direct Line |

## What is real, mocked, simulated

| Part | Status |
|---|---|
| Job offers | **Real** public listings from profesia.sk, snapshot 28 Nov 2026; recruiter names, e-mails and phone numbers removed (shown as `[contact removed]`, `[e-mail removed]` …) |
| Skills and flags per offer | **Measured** — extracted by an LLM (Perun, GLM-5.3) and kept only when the verbatim quote is found in the offer |
| Candidate profile | **Created by the user**; the demo profile (Alex Kovac) is **SIMULATED** |
| JobBoard portal and API | **Mock** — stands in for a portal integration that would have to be agreed with a real portal (profesia.sk forbids automated applications) |
| Applications | **Simulated** — stored locally, never sent to employers; every screen says so |
| Demo candidate (Alex Kovac) | **Simulated** — inserted only when the user clicks "Load demo profile" (`lib/demo-profile.ts`), never seeded automatically |

JobBoard has its own name and design and is not affiliated with Profesia.

## JobBoard API (simulated)

`POST /api/board/applications`

```json
{ "offer_id": "5378949",
  "candidate": { "name": "Alex Kovac", "email": "alex.kovac@example.com" },
  "cv": { "filename": "cv.pdf", "mime": "application/pdf", "base64": "..." },
  "cv_text": "optional, instead of cv",
  "cover_letter": "optional",
  "mode": "review",
  "match_score": 86 }
```

→ `201 { id, status: "received", simulated: true, url }`. Errors: `401` wrong `X-Board-Key`, `404` unknown offer,
`422 { fields }` validation. `mode` is `review` (candidate clicked *Approve & send*) or `auto` (sent because the
match score passed the candidate's threshold).

`GET /api/board/applications?offer_id=…` lists received applications (without CV bytes).

## Where the data comes from

The scraper and LLM pipeline live outside this repository (hackathon workspace `market/`):
profesia.sk IT category → requirement extraction with verbatim evidence → market statistics and offer flags →
`export_board_data.py` writes `data/board_offers.json.gz` here.
