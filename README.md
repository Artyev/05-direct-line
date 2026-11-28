# Direct Line

Evidence-based job applications for IT juniors in Slovakia (DTIT Hackathon 2026, Challenge 5 "Make It Disappear").

This repository contains **JobBoard** — a simulated job portal used to demonstrate how Direct Line sends
applications — and the **Direct Line** candidate app (onboarding, experience, jobs, resume, applications, receipt).

| Path | What |
|---|---|
| `web/` | Next.js 16 app (TypeScript, Tailwind, built-in `node:sqlite`). JobBoard lives at `/board`, its API at `/api/board/*`. Direct Line lives at `/onboarding` and `/(app)/*`. |
| `data/board_offers.json.gz` | Seed data: 1 018 IT job offers in Slovakia with verified skills and reality-check flags. |
| `data/demo/` | **SIMULATED** fixtures for the import flow (demo repository, demo sessions, demo CV). |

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
All environment variables are listed and explained in `web/.env.example` (`BOARD_API_KEY` protects the API;
`DL_BOARD_URL` sets the base URL Direct Line uses to reach the JobBoard API over HTTP; `DL_DB_PATH`, `DL_SEED_PATH`
override file locations).

```bash
npm test           # unit tests (Vitest): application validation, skill keys, matching, gaps, gap filters, skill guides, job filters, job display, profile validators, source labels, LLM parsing, git signals, sessions, extraction, GitHub URLs, resume facts, resume claim check, board client, simulated replies, receipt
npm run lint       # ESLint
npm run build      # type check + production build
```

## Routes

| Route | What |
|---|---|
| `/onboarding?step=1` | Create the profile, pick a source (Git / sessions / resume) |
| `/onboarding?step=2` | Review skill proposals and confirm what you did yourself |
| `/onboarding?step=3` | Search preferences (including Auto mode and its threshold) |
| `/onboarding/import/git` | Import a GitHub repository, a local folder, or the demo repository |
| `/onboarding/import/sessions` | Import Claude Code / Codex `.jsonl` sessions or the demo sessions |
| `/onboarding/import/resume` | Import a CV PDF or the demo resume |
| `/jobs` | Ranked offers for the verified profile: role chips, filters, top-gap callout, pagination |
| `/jobs/[id]` | Offer detail: reality check, requirements with verbatim evidence, match score, about the role, "Create resume" |
| `/skills` | Skill gaps: the next skill to build, demand and estimated score gain per skill, role and sort filters |
| `/resume?offer=<id>&tab=resume\|letter&evidence=1` | Resume + cover letter for one job, built from verified facts; editor, preview, evidence toggle, **Approve & send to JobBoard** |
| `/api/resume/[offerId]/pdf` | Downloads the stored resume as an A4 PDF; 404 JSON when no resume exists |
| `/experience` | Skills, projects, and the "To review" tab |
| `/applications?status=&q=&id=` | Track applications sent to JobBoard, SIMULATED employer replies, Auto mode card, status history |
| `/receipt` | Hassle Receipt: measured / estimated / simulated numbers for this user's work |
| `/integrations` | Past imports and links to the import pages |
| `/board` | JobBoard (simulated portal) |

## Code map (`web/src`)

| File | Responsibility |
|---|---|
| `lib/db.ts` | SQLite connection, schema (incl. `imports`, `skill_proposals`, `skill_guides`, `resumes`, `dl_applications`, `application_events`), guarded `ALTER TABLE` for `resumes.created_at`, seeding from `data/board_offers.json.gz` |
| `lib/board.ts` | Queries: offers list/filter/detail, store and read simulated applications |
| `lib/application-input.ts` | Application type, validation rules, API body parsing — pure, unit-tested |
| `lib/board-client.ts` | Client side of the JobBoard API: payload type, `mapBoardResponse`, `mapNetworkError`, `resumePlainText` — pure, unit-tested |
| `lib/send-application.ts` | Server-only sender: builds the PDF, POSTs to the JobBoard API over HTTP (15 s timeout), records the result |
| `lib/applications.ts` | Storage of sent applications and their events: `recordSent`, `listApplications`, `getApplication`, `addReply`, `countsByStatus` |
| `lib/simulated-replies.ts` | SIMULATED employer replies, deterministic and weighted by score — pure, unit-tested |
| `lib/receipt.ts` | Hassle Receipt math: median, manual range, labels — pure, unit-tested |
| `lib/resume-pdf.ts` | Resume PDF renderer: self-contained PDF writer with the bundled Noto Sans embedded (A4), shared by the download route and the sender |
| `lib/resume-build.ts` | Shared "facts → draft → save" pipeline used by `/resume` and Auto mode |
| `lib/skills.ts` | Skill identity: canonical keys, aliases, IMPLIES graph — pure, unit-tested |
| `lib/profile.ts` | The single candidate profile + skills + projects: types, DB access, async render wrappers |
| `lib/profile-input.ts` | Validators for profile, prefs, skills, projects, manual skills, skill decisions — pure, unit-tested |
| `lib/proposals.ts` | Imports and skill proposals: storage, grouping, transactional resolution, open-proposal lookup |
| `lib/llm.ts` | Server-only Perun client (`chatJson`), retries, typed errors |
| `lib/llm-parse.ts` | Tolerant JSON extraction and verbatim-quote check — pure, unit-tested |
| `lib/import/types.ts` | `SourceDigest`, `Signal`, text clipping |
| `lib/import/git-signals.ts` | Data-driven file → skill rules — pure, unit-tested |
| `lib/import/github.ts` | GitHub REST reader (URL parsing is pure and tested) |
| `lib/import/local-git.ts` | Local repository reader via `execFile("git", …)` |
| `lib/import/sessions.ts` | Claude Code / Codex JSONL parser — pure, unit-tested |
| `lib/import/resume.ts` | CV PDF → text with `unpdf` |
| `lib/import/extract.ts` | Signals + LLM → validated proposals (injectable LLM) — unit-tested |
| `lib/import/demo-*.ts` | SIMULATED demo readers (repository, sessions, resume) |
| `lib/demo-profile.ts` | SIMULATED demo candidate (Alex Kovac) loaded on demand via `loadDemoProfile()` |
| `lib/families.ts` | Human labels for role families — pure, unit-tested |
| `lib/source-label.ts` | Formats a skill's source into a short label — pure, unit-tested |
| `lib/matching.ts` | Pure scoring engine: requirement matching, weighted score, summary, `fullMatch` — unit-tested |
| `lib/gaps.ts` | Pure skill-gap analysis: demand, new full matches, average score gain — unit-tested |
| `lib/jobs.ts` | Offer search over the profile: SQL filtering by prefs + UI filters, scoring via `matching.ts`, gap input for `gaps.ts` |
| `lib/job-filters.ts` | `/jobs` URL filters: parsing, validation, href building, pagination — pure, unit-tested |
| `lib/job-display.ts` | Job presentation helpers: labels, location/salary formatting, flag filtering, language rows — pure, unit-tested |
| `lib/gap-filters.ts` | `/skills` URL state: role family, selected skill, sort order, href building — pure, unit-tested |
| `lib/skill-guide.ts` | Curated learning guide for ~30 common junior skills — pure, unit-tested |
| `lib/skill-guide-ai.ts` | AI fallback guide (one LLM call, cached in `skill_guides`); returns null on failure |
| `components/nav.ts` | Single source of truth for the sidebar navigation |
| `components/icons.tsx` | Inline SVG icons (stroke 1.5, currentColor) |
| `components/ui/*` | Shared primitives: Button/LinkButton, Card, StatusBadge, PageHeader, Breadcrumb, EmptyState |
| `app/(app)/*` | Direct Line shell (sidebar + top bar) and pages: `/jobs`, `/jobs/[id]`, `/skills`, `/resume`, `/experience`, `/applications`, `/receipt`, `/integrations` |
| `lib/resume-facts.ts` | Builds the fact list a resume may use (verified/partial only, public URLs only) — pure, unit-tested |
| `lib/resume-draft.ts` | LLM draft + `checkDraft` claim check + deterministic `templateDraft` + `offerLanguage` — pure except the injected LLM, unit-tested |
| `lib/resumes.ts` | Storage of generated resumes (`resumes` table, incl. `created_at`), defensive JSON parsing |
| `app/onboarding/*` | Onboarding steps and the three import pages (`/import/git`, `/import/sessions`, `/import/resume`) |
| `app/board/*` | Portal pages: list, offer, apply form (Server Action), confirmation; `loading`, `error`, `not-found` states |
| `app/api/board/applications/route.ts` | Mock partner API used by Direct Line |
| `app/api/resume/[offerId]/pdf/route.ts` | Resume PDF download (delegates to `lib/resume-pdf.ts`) |

## Dependencies

Runtime: `next`, `react`, `react-dom`, `unpdf` (CV PDF text extraction, used only on the server).
The resume PDF is produced by `lib/resume-pdf.ts` itself — a small TrueType reader plus a PDF writer —
so no PDF library is needed.

## What is real, mocked, simulated

| Part | Status |
|---|---|
| Job offers | **Real** public listings from profesia.sk, snapshot 28 Nov 2026; recruiter names, e-mails and phone numbers removed (shown as `[contact removed]`, `[e-mail removed]` …) |
| Skills and flags per offer | **Measured** — extracted by an LLM (Perun, GLM-5.3) and kept only when the verbatim quote is found in the offer |
| Candidate profile | **Created by the user** in onboarding; starts empty, so every score is low or "not enough data" until experience is added |
| Candidate profile (Alex Kovac) | **Simulated** demo candidate — inserted only when the user clicks "Load demo profile" (`lib/demo-profile.ts`), never seeded automatically |
| Match score | **Computed** by rules in `lib/matching.ts` (deterministic, no LLM) |
| Skill gaps | **Computed** by rules in `lib/gaps.ts` over the current search result (deterministic, no LLM) |
| Skill guides | **Curated** text in `lib/skill-guide.ts`; skills without an entry get an **AI-generated** fallback (GLM-5.3), labelled "AI-generated guide" in the UI |
| Git import | **Real** GitHub API / local git; the demo repository is **SIMULATED** |
| Session import | **Real** file parsing; the demo sessions are **SIMULATED** |
| Resume import | **Real** PDF text extraction (`unpdf`); the demo resume is **SIMULATED** |
| Skill proposals | **LLM** (GLM-5.3), quotes verified by code; deterministic file signals are computed without the LLM |
| Resume and cover letter | **Drafted by an LLM** (GLM-5.3) from verified facts only; every line checked by code (`checkDraft`), untraceable lines removed and listed |
| Sending applications | **Real HTTP call** to the JobBoard mock API (`POST /api/board/applications`, 15 s timeout, `X-Board-Key` when `BOARD_API_KEY` is set); nothing reaches real employers |
| Employer replies | **SIMULATED** (deterministic, weighted by match score — `lib/simulated-replies.ts`); every event is marked `simulated = 1` and labelled in the UI |
| Hassle Receipt | **Measured / estimated labels per number**: counts and medians come from the app's own timestamps; the manual baseline is an estimate with its source stated |
| JobBoard portal and API | **Mock** — stands in for a portal integration that would have to be agreed with a real portal (profesia.sk forbids automated applications) |
| Applications | **Simulated** — stored locally, never sent to employers; every screen says so |

JobBoard has its own name and design and is not affiliated with Profesia.

## JobBoard API (simulated)

`POST /api/board/applications`

```json
{ "offer_id": "5378949",
  "candidate": { "name": "Alex Kovac", "email": "alex.kovac@example.com" },
  "cv": { "filename": "resume.pdf", "mime": "application/pdf", "base64": "..." },
  "cv_text": "optional, instead of cv",
  "cover_letter": "optional",
  "source": "direct-line",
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
