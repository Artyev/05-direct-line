# JobMaxxer

**A better way to apply for your first job in IT**, by team **Direct Line**. DTIT Hackathon 2026, Challenge 5 "Make
It Disappear".

A student spends 10–30 minutes on every application: reading the offer, comparing it with what they can do, rewriting
the CV and a letter. They repeat this dozens of times. JobMaxxer removes that routine **without letting the AI
invent anything**:
- every requirement is shown with a verbatim quote from the offer;
- every CV line is checked by code: project lines must trace to a fact the student confirmed, and any sentence that
  names a skill the student has not confirmed (from ~1 000 skills in the market) or a number of years no fact states
  is removed and listed;
- nothing is sent without the student's say: one click per application, or Auto mode, which the student switches on
  with their own threshold.

| | |
|---|---|
| ![Jobs](docs/screens/jobs.png) | ![Job detail](docs/screens/job-detail.png) |
| ![Resume with evidence](docs/screens/resume.png) | ![Hassle Receipt](docs/screens/receipt.png) |
| ![Skills interview](docs/screens/interview.png) | ![Applications: what was sent, what happened, what to try next](docs/screens/applications.png) |
| ![Weekly goals](docs/screens/goals.png) | ![Skill gaps](docs/screens/skill-gaps.png) |

**Try it in one click:** run the app, then click **Load demo profile** on the first screen. You get the SIMULATED
student Alex Kovac with three weeks of history. [docs/demo-script.md](docs/demo-script.md) walks through the pitch
deck slide by slide.

## The journey (pitch deck → app)

| Slide | What the deck promises | Where it lives |
|---|---|---|
| 3 | 10–30 min per application, 102 days to a first offer, 10–100 h | `/receipt` (with labels and sources) |
| 4 | Requirements per vacancy, proof of experience | `/jobs/[id]`: verbatim quotes, a status per requirement, Reality check |
| 6 | Scan repos and chat history (skills, technologies, projects) | `/onboarding/import/*`: GitHub / local git, Claude Code & Codex `.jsonl`, CV PDF; a Git import also adds the repo as a project |
| 6 | One-time skills interview; keep it current in chat | `/interview`: the code asks, GLM classifies, code validates, every save can be undone |
| 6 | Tailor the CV (Harvard / MIT / Europass guidelines, lead with relevant work) | `/resume`: verified facts only, irrelevant projects left out, PDF |
| 6 | Rank vacancies; apply manually or auto-apply at 90 %+ | `/jobs`, **Approve & send** → JobBoard API; Auto mode: the daily search (and **Run now**) sends every new job at or above the threshold, max 5 per run, and lists them in its report; **Send them now** on `/applications` |
| FigJam | Search once a day at 20:00 or run it now; report by e-mail | Jobs header **Run now**, in-process scheduler, `/reports` (the e-mail is SIMULATED) |
| 7 | Skill gaps; weekly goals; email integration | `/skills`, `/goals`, the demo inbox on `/applications` (SIMULATED) |
| 8 | What was sent → what happened → what to try next; opt-in group insights | `/applications` panel and the resume page (next draft), a SIMULATED opt-in cohort (incl. which project to feature) |

## How the AI is used, and how it is kept honest

| Where | Model | What the code checks |
|---|---|---|
| Requirements per offer (offline pipeline) | GLM-5.3 on Perun | each skill's quote must occur in the offer text (`evidence_ok`) |
| Skill proposals from imports | GLM-5.3 | the quote must occur in the source; "who did it" is corrected by code (a request to the AI is an AI action, and commits of unknown authors are *unclear*) |
| Resume + cover letter | GLM-5.3 | `checkDraft` removes any project line without a known fact, any sentence (headline, summary, bullets, letter) naming a skill the student has not confirmed — the job's, the profile's and ~1 000 market skill names, plurals included — or a number of years no fact states, plus non-public links and leaked ids; the skills list is built by code; `/receipt` re-checks every sent resume |
| Skills interview (`/interview`) | GLM-5.3 | questions are chosen and ordered by code; a free-text answer is classified, then `validateClassification` applies code rules (an explicit denial such as "AI wrote it" can never be *verified*; *verified*/*partial* need a contribution); an update's skill name must occur in the student's own text; nothing is saved without a clear answer or Confirm, and every save can be undone |
| Skill guide fallback | GLM-5.3 | shape validation; labelled "AI-generated guide" |
| **Match score, skill gaps, flags** | **none** | deterministic rules (`lib/matching.ts`, `lib/gaps.ts`), so the same input always gives the same, explainable number |

Every LLM call has a timeout, retries, a non-empty check and a typed error. If the LLM is unavailable, imports fall back
to file signals and the resume falls back to a deterministic template draft. **The app runs without an API key.**

## Challenge 5 checklist

What the brief asks (deck slide 3) and where to see it. The flow in row 02 is exactly what `npm run e2e` walks through.

| # | Requirement | Where it is in JobMaxxer |
|---|---|---|
| 01 | **Meaningful hassle** — one person, one trigger, one task | An IT student in Slovakia (**person**) finds a job offer they want (**trigger**) and has to tailor a CV and letter to it and apply (**task**): 10–30 min each, repeated dozens of times. |
| 02 | **Working thin slice** — UI connected to logic, one flow from input to usable outcome | Input: GitHub repo / session files / CV PDF → skills interview (`/interview`) → ranked offers (`/jobs`) → job detail with quoted requirements → **Tailor resume** → **Generate** (resume + Slovak/English letter + PDF) → **Approve & send** → `POST /api/board/applications` → record on `/applications` and on JobBoard (`/board/applications/[id]`). |
| 03 | **AI-supported result** — not chat only | GLM-5.3 reads imports, classifies interview answers and drafts the resume and letter; the result is a PDF and a sent application. Code checks every AI output ([table above](#how-the-ai-is-used-and-how-it-is-kept-honest)). |
| 04 | **Hassle Receipt** — before vs. after, every figure labelled | [Hassle Receipt](#hassle-receipt) below; the in-app version is `/receipt`. |
| 05 | **Non-ideal case** — missing input, ambiguity or failed action | [Non-ideal cases](#non-ideal-cases) below: 10 cases, each with the app's answer. |
| 06 | **Human control** — uncertainty visible, human review, drafts vs. simulations vs. completed actions | [Human control and what stays manual](#human-control-and-what-stays-manual) below. |

## Hassle Receipt

One application, before and after (same figures as the pitch deck, slide 15). **Measured** = counted or timed in the
prototype (e2e run, app timestamps); **Estimated** = team estimate; **Simulated** = JobBoard, the employer inbox and
the demo student's history.

| What | Before (manual) | With JobMaxxer |
|---|---|---|
| Manual steps | ≈ 9: find, read, pick projects, edit CV, write letter, export, open portal, fill form, upload — *Estimated* | 3 clicks: Tailor resume → Generate → Approve & send — *Measured* |
| Active human time | 10–30 min per application — *Estimated* | ≈ 2–4 s to draft (*Measured*, e2e and QA runs) + 1–3 min to review (*Estimated*) |
| Re-entry and handovers | CV retyped per site; 3–4 tools (portal, chatbot, editor, sheet) — *Estimated* | Profile entered once (*Measured*); sent by API to JobBoard and replies matched to applications (*Simulated*) |
| Review and corrections | Check every AI-written line for invented skills — *Estimated* | Code removes unverified claims before sending; `/receipt` re-checks the sent CVs: 0 left in 7 sent CVs of the demo history (*Measured* by the re-check; the history is *Simulated*) |

Context on `/receipt`: 10–30 min per application (*Estimated*), 102 days median to a first offer (*External*: Huntr
Q3 2026 report, 667 users), 10–100 h over a search of 60–200 applications (*Illustrative*).

## Non-ideal cases

| Case | What JobMaxxer does |
|---|---|
| No AI key, or the LLM fails | Imports fall back to file signals, the resume to a deterministic template draft (labelled), the interview's quick replies keep working; every LLM call has a timeout, retries and a non-empty check. A CV PDF import without AI finds nothing (known limitation). |
| Unclear interview answer | One follow-up question; if still unclear, the skill stays open — nothing is saved. |
| "The AI wrote it, I only ran it" | Code rule: an explicit denial can never become *verified*; an own action ("I ran…") is at most *partial*. |
| Offer names no concrete technology | "Not enough data to score" instead of an invented number. |
| Offer says junior but asks for 2+ years | Reality check flag on the job, with its evidence; the job is not hidden. |
| A skill you have not confirmed, or a number of years, appears in the resume (typed or written by the AI) | The sentence is removed and listed with the reason. |
| JobBoard down or slow | "JobBoard did not answer within 15 seconds. Nothing was sent — try again." / "Could not reach JobBoard…"; no application is recorded. |
| Sending twice to the same job | Refused before the call: "Already sent on …". |
| An e-mail that names the employer but not the role | Not applied automatically; it waits under "Needs your confirmation". |
| Wrong or missing form input, wrong or empty file | A clear message next to the field (profile, preferences, imports, JobBoard apply form); the typed values are kept on the profile and preferences forms. |

## Human control and what stays manual

**The student decides:**
- every skill: *verified*, *partly verified* or *no experience* (in the interview or on cards); every answer can be undone;
- every application: the resume is a **draft** (editable, with "Show evidence") until **Approve & send**;
- Auto mode is off by default; the student switches it on and sets the threshold; it sends at most 5 jobs per run, only to JobBoard, and every one is listed in the daily report and on `/applications` ("sent automatically");
- unsure e-mail matches are confirmed or dismissed by the student.

**Drafts, simulations and completed actions look different:**
- draft = the resume editor before sending;
- simulated = everything marked **SIMULATED** or **Demo data** (JobBoard banner, employer replies and e-mails, cohort, the demo student, report e-mail);
- completed = a sent application with its date, the JobBoard id and a snapshot of what was sent.

**What remains manual:**
- applying on real portals (JobBoard stands in for them);
- interviews and replies to employers;
- judging one's own skills: *Verified* means *confirmed by the student* on the evidence shown, not checked by a third party;
- offers outside the 28 Nov 2026 snapshot.

## Repository

| Path | What |
|---|---|
| `web/` | Next.js 16 app (TypeScript, Tailwind, built-in `node:sqlite`). JobMaxxer: `/onboarding` and `/(app)/*`. JobBoard: `/board`, API `/api/board/*`. |
| `data/board_offers.json.gz` | Seed data: 1 018 IT job offers in Slovakia with verified skills and reality-check flags. |
| `data/demo/` | **SIMULATED** fixtures for the import flow (demo repository, demo sessions, demo CV). |
| `docs/` | Design specs (thin slice, [JobMaxxer pitch](docs/superpowers/specs/2026-11-29-jobmaxxer-pitch-design.md)), plan, [demo script](docs/demo-script.md), screenshots. |

## Run

Requires **Node.js ≥ 22.13** (built-in `node:sqlite`; `.nvmrc` pins 22).

```bash
cd web
npm install
cp .env.example .env.local   # optional: PERUN_APP_KEY enables the AI features; without it the app still works
npm run dev        # http://localhost:3000 → onboarding; "Load demo profile" = SIMULATED student + 3 weeks of history
```

On first request the app creates `data/directline.db` (git-ignored) from the seed file. The offers table is
reloaded automatically when the seed file changes; simulated applications are kept.
All environment variables are listed and explained in `web/.env.example` (`BOARD_API_KEY` protects the API;
`DL_APP_URL` sets the link in the daily search report; `DL_SCHEDULER=off` disables the daily search scheduler; `DL_BOARD_URL` sets the base URL JobMaxxer uses to reach the JobBoard API over HTTP; `DL_DB_PATH`, `DL_SEED_PATH`
override file locations).

```bash
npm test           # unit tests (Vitest): application validation, skill keys, matching, gaps, gap filters, skill guides, job filters, job display, profile validators, source labels, LLM parsing, git signals, sessions, extraction, GitHub URLs, resume facts, resume relevance, resume claim check, weekly goals, board client, simulated replies, receipt, snapshots, email matcher, simulated inbox, next draft, cohort
npm run lint       # ESLint
npm run build      # type check + production build
npm run e2e        # whole journey in headless Chromium against a running app (E2E_BASE_URL, default :3000)
```

`npm run e2e` needs a Chromium binary: `npx playwright-core install chromium` once, or set `CHROME_PATH`.
It loads the SIMULATED demo profile, which replaces the current profile in the local database.

## Routes

| Route | What |
|---|---|
| `/onboarding?step=1` | Create the profile, pick a source (Git / sessions / resume), or load the demo profile |
| `/onboarding?step=2` | Confirm imported findings (the skills interview is the main path; cards are optional) |
| `/onboarding?step=3` | Search preferences; saving continues to `/jobs` |
| `/onboarding/import/git` | Import a GitHub repository, a local folder, or the demo repository (`?from=app` returns to the interview) |
| `/onboarding/import/sessions` | Import Claude Code / Codex `.jsonl` sessions or the demo sessions |
| `/onboarding/import/resume` | Import a CV PDF or the demo resume |
| `/jobs` | Ranked offers for the verified profile: daily search line + Run now, role chips, search with "More filters", one-line skill tip, Applied chip, pagination |
| `/jobs/[id]` | Offer detail: reality check, requirements with the offer's words, match score and how it is computed, one primary action (Tailor resume / View application) |
| `/reports?id=` | Daily search reports (tab under Jobs): the report e-mail per run (SIMULATED, not sent) |
| `/skills` | Skill gaps: the next skill to build, demand and estimated match gain per skill, role and sort filters |
| `/goals` | Weekly goals (tab under Skills): practice / extend a project / build from scratch; one action per state |
| `/experience` | Profile → Experience: skills, projects, and the "To review" tab |
| `/interview` | Profile → Skills interview: one code-chosen question at a time (quick replies or free text), Undo on every save, "keep it current" updates with Confirm |
| `/integrations` | Profile → Sources: past imports and links to the import pages |
| `/resume?offer=<id>&tab=resume\|letter&evidence=1` | Tailored resume + cover letter for one job (opened from the job or an application, no menu entry; without a known job → `/jobs`), built from verified facts; editor, preview, evidence toggle, **Approve & send to JobBoard** |
| `/api/resume/[offerId]/pdf` | Downloads the stored resume as an A4 PDF; 404 JSON when no resume exists |
| `/applications?status=&q=&id=` | Applications sent to JobBoard: **Connect email (demo)** → SIMULATED inbox + Sync, emails matched to applications ("Needs your confirmation" when unsure), Auto mode card (only when auto mode is on), history panel *What was sent → What happened → What to try next*, opt-in group insights (SIMULATED cohort) |
| `/preferences` | About you, what jobs to look for, how to apply (review / auto + threshold), daily search time, privacy |
| `/receipt` | Hassle Receipt (not in the menu): measured / estimated / simulated numbers for this user's work |
| `/board` | JobBoard (simulated portal) |

## Code map (`web/src`)

| File | Responsibility |
|---|---|
| `lib/db.ts` | SQLite connection, schema (incl. `imports`, `skill_proposals`, `skill_guides`, `resumes`, `dl_applications`, `application_events`, `application_snapshots`, `inbox_emails`, `interview_messages`, `weekly_goals`, `settings`, `search_runs`), guarded `ALTER TABLE` for `resumes.created_at`, seeding from `data/board_offers.json.gz` |
| `lib/board.ts` | Queries: offers list/filter/detail, store and read simulated applications |
| `lib/application-input.ts` | Application type, validation rules, API body parsing — pure, unit-tested |
| `lib/board-client.ts` | Client side of the JobBoard API: payload type, `mapBoardResponse`, `mapNetworkError`, `resumePlainText` — pure, unit-tested |
| `lib/send-application.ts` | Server-only sender: builds the PDF, POSTs to the JobBoard API over HTTP (15 s timeout), records the result |
| `lib/applications.ts` | Storage of sent applications and their events: `recordSent`, `listApplications`, `getApplication`, `addReply`, `countsByStatus` |
| `lib/simulated-replies.ts` | SIMULATED employer replies, deterministic and weighted by score — pure, unit-tested |
| `lib/application-snapshot.ts` | "What was sent": snapshot from the draft (highlighted = first project), CV version = snapshots so far + 1 — pure, unit-tested |
| `lib/snapshots.ts` | Storage of `application_snapshots` (written in `recordSent`'s transaction); demo-seed helper `insertSnapshot` |
| `lib/email-match.ts` | Email → application matcher (employer + role words, diacritics-insensitive), kind from EN/SK keywords, `planInbox` (idempotent by email id) — pure, unit-tested |
| `lib/simulated-inbox.ts` | SIMULATED employer emails per sync week (Slovak/English, some without the role title) — pure, unit-tested |
| `lib/inbox.ts` | Storage of `inbox_emails`; `applyEmailToApplication` (one transaction, never twice); demo-seed helper `insertInboxEmail` |
| `lib/inbox-sync.ts` | One Sync: generate the week's emails, store them, auto-apply exact matches |
| `lib/settings.ts` | Key/value `settings` (`email_connected`, `email_synced_at`, `email_sync_count`, `cohort_opt_in`); `setSetting` |
| `lib/next-draft.ts` | "What to try next": 3 explicit rules over the student's own history, n ≥ 2 per group, correlation wording — pure, unit-tested |
| `lib/cohort-sim.ts` | SIMULATED cohort of 40 synthetic students and its aggregates (n per group, small groups hidden) — pure, unit-tested |
| `lib/receipt.ts` | Hassle Receipt math: median, manual range, labels — pure, unit-tested |
| `lib/resume-pdf.ts` | Resume PDF renderer (pdf-lib, A4, bundled Noto Sans for Slovak letters), shared by the download route and the sender |
| `lib/daily-search.ts` | Daily search logic: when a run is due, what changed since the previous run, the report e-mail text — pure, unit-tested |
| `lib/daily-search-run.ts` | One run without a request scope: re-score, diff, write and store the report; a repeated Run now within 30 s returns the last run |
| `lib/daily-search-scheduler.ts` + `instrumentation.ts` | In-process scheduler started with the server; checks every minute (`DL_SCHEDULER=off` disables it) |
| `lib/search-runs.ts` | Storage of runs and their report e-mails (`search_runs`) |
| `lib/value.ts` | Shared helpers for untrusted values: `isObject`, `asText`, `collapseWhitespace`, `formText` — pure, unit-tested |
| `lib/resume-build.ts` | Shared "facts → draft → save" pipeline used by `/resume` and Auto mode |
| `lib/skills.ts` | Skill identity: canonical keys, aliases, IMPLIES graph — pure, unit-tested |
| `lib/profile.ts` | The single candidate profile + skills + projects: types, DB access, async render wrappers |
| `lib/profile-input.ts` | Validators for profile, prefs, skills, projects, manual skills, skill decisions — pure, unit-tested |
| `lib/proposals.ts` | Imports and skill proposals: storage (no duplicate open proposals per skill), grouping, transactional resolution, open-proposal lookup |
| `lib/auto-send.ts` | Auto mode rules: which jobs qualify (score ≥ threshold, not yet sent, max 5) and what blocks sending — pure, unit-tested |
| `lib/interview.ts` | Skills interview: question queue (demand, AI-generated first), chips → decisions, transcript meta parsing, chat state from the transcript — pure, unit-tested |
| `lib/interview-llm.ts` | `classifyAnswer` / `parseUpdate` (injectable LLM) + code validation (`validateClassification`, denial rule, `validateUpdate`) — unit-tested |
| `lib/interview-store.ts` | `interview_messages` transcript, saves with a before-snapshot, transactional `undoSave`, `loadQueue` |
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
| `app/(app)/*` | JobMaxxer shell (sidebar + top bar) and pages: `/jobs`, `/jobs/[id]`, `/skills`, `/goals`, `/resume`, `/experience`, `/interview`, `/applications`, `/receipt`, `/integrations` |
| `lib/resume-facts.ts` | Builds the fact list a resume may use (verified/partial only, public URLs only, relevant projects only) — pure, unit-tested |
| `lib/resume-relevance.ts` | `rankProjectsForJob`: projects scored by the job's requirement keys found as whole words in their text or linked skills (incl. IMPLIES); keeps 1–3, lists the rest as left out — pure, unit-tested |
| `lib/weekly-goals.ts` | `proposeGoals`: practice / extend / build goals from the gaps and projects (rule table, deterministic ids), `mergeWeek`, `parseGoal` — pure, unit-tested |
| `lib/goals.ts` | `weekly_goals` storage (`listGoalsForWeek`, `listPastGoals`, `insertGoal`, `setGoalStatus`) and `suggestGoals(profile)` |
| `lib/resume-draft.ts` | LLM draft + `checkDraft` claim check + deterministic `templateDraft` + `offerLanguage` — pure except the injected LLM, unit-tested |
| `lib/resume-guidelines.ts` | Cited resume guidelines (Harvard FAS career services, MIT CAPD, Europass): which ones code guarantees, which ones go into the prompt; the model reports the ids it applied — pure, unit-tested |
| `lib/resumes.ts` | Storage of generated resumes (`resumes` table, incl. `created_at`), defensive JSON parsing |
| `app/onboarding/*` | Onboarding steps and the three import pages (`/onboarding/import/git`, `/onboarding/import/sessions`, `/onboarding/import/resume`) |
| `app/board/*` | Portal pages: list, offer, apply form (Server Action), confirmation; `loading`, `error`, `not-found` states |
| `app/api/board/applications/route.ts` | Mock partner API used by JobMaxxer |
| `app/api/resume/[offerId]/pdf/route.ts` | Resume PDF download (delegates to `lib/resume-pdf.ts`) |

## Dependencies

Runtime: `next`, `react`, `react-dom`, `unpdf` (CV PDF → text), `pdf-lib` + `@pdf-lib/fontkit` (resume PDF; Noto Sans
is bundled in `web/assets/fonts`, OFL). Dev: TypeScript, ESLint, Vitest, Tailwind, `playwright-core` (e2e only).
No native modules: SQLite is Node's built-in `node:sqlite`.

## What is real, mocked, simulated

| Part | Status |
|---|---|
| Job offers | **Real** public listings from profesia.sk, snapshot 28 Nov 2026; recruiter names, e-mails and phone numbers removed (shown as `[contact removed]`, `[e-mail removed]` …) |
| Skills per offer | **AI + checked** — extracted by an LLM (Perun, GLM-5.3) and kept only when the verbatim quote is found in the offer |
| Role family, seniority / junior, work mode, languages, years of experience per offer | **AI, not quote-checked** — classified by the same LLM pass; the "1 018 IT offers" and "210 junior" counts and the junior filter depend on it |
| Reality-check flags | **Computed** by rules over the snapshot (`pipeline/flag_offers.py`); "junior but asks for 2+ years" is shown only with the offer's own words; a salary-vs-market flag is computed but hidden as too noisy |
| Minimum salary | **Estimated** where converted (CZK at 25 per EUR, hourly × 168 h, yearly ÷ 12) |
| Candidate profile | **Created by the user** in onboarding; starts empty, so every score is low or "not enough data" until experience is added |
| Candidate profile (Alex Kovac) | **Simulated** demo candidate — inserted only when the user clicks "Load demo profile" (`lib/demo-profile.ts`), never seeded automatically |
| Match score | **Computed** by rules in `lib/matching.ts` (deterministic, no LLM) |
| Weekly goals | **Computed** — generated by code from your skill gaps and projects, no LLM (`lib/weekly-goals.ts`) |
| Resume project selection | **Computed** — projects ranked by overlap with the job's requirements, unrelated ones left out (`lib/resume-relevance.ts`) |
| Skill gaps | **Computed** by rules in `lib/gaps.ts` over the current search result (deterministic, no LLM) |
| Skill guides | **Curated** text in `lib/skill-guide.ts`; skills without an entry get an **AI-generated** fallback (GLM-5.3), labelled "AI-generated guide" in the UI |
| Git import | **Real** GitHub API / local git; the demo repository is **SIMULATED** |
| Session import | **Real** file parsing; the demo sessions are **SIMULATED** |
| Resume import | **Real** PDF text extraction (`unpdf`); the demo resume is **SIMULATED** |
| Skill proposals | **LLM** (GLM-5.3), quotes verified by code; deterministic file signals are computed without the LLM |
| Skills interview | Questions chosen by code; free-text answers classified by GLM-5.3, validated by code, every save undoable. Without an LLM the quick-reply buttons still work |
| Resume and cover letter | **Drafted by an LLM** (GLM-5.3) from verified facts only; every line checked by code (`checkDraft`), untraceable lines removed and listed; follows cited Harvard / MIT / Europass guidelines (code-guaranteed ones marked, the AI's own report labelled as such) |
| Sending applications | **Real HTTP call** to the JobBoard mock API (`POST /api/board/applications`, 15 s timeout, `X-Board-Key` when `BOARD_API_KEY` is set); nothing reaches real employers |
| Employer replies | **SIMULATED** (deterministic, weighted by match score — `lib/simulated-replies.ts`); every event is marked `simulated = 1` and labelled in the UI |
| Email inbox | **SIMULATED** demo inbox — no mailbox is read; emails are generated per Sync (`lib/simulated-inbox.ts`), stored with `simulated = 1` and labelled. A real version would use read-only Gmail/Outlook access |
| Email matching | **Computed** by rules (`lib/email-match.ts`, no LLM); only exact matches change a status, unsure ones wait for the student's confirmation |
| What was sent (CV version, highlighted project) | **Measured** — snapshot of the resume actually sent, recorded with the application |
| What to try next | **Computed** from the student's own history (counts shown, n ≥ 2 per group, "correlation, not cause") |
| Group insights | **SIMULATED** — 40 synthetic students hard-coded in `lib/cohort-sim.ts`; opt-in toggle only; every number labelled SIMULATED |
| Hassle Receipt | **Measured / estimated / external / illustrative label per number**: counts and medians come from the app's own timestamps and the claim check; the manual baseline is an estimate with its source stated |
| JobBoard portal and API | **Mock** — stands in for a portal integration that would have to be agreed with a real portal (profesia.sk forbids automated applications) |
| Applications | **Simulated** — stored locally and sent only to JobBoard, never to employers; their later statuses (Interview / Offer / Rejected) come from simulated replies |
| Demo story | **SIMULATED** — "Load demo profile" also writes 7 past applications with outcomes, matched e-mails, weekly goals, three past search runs and open import findings (`lib/demo-story.ts`); the top bar says "Demo data" |
| Daily search | **Real** re-scoring of the snapshot for your profile at the chosen time (in-process scheduler, runs while the app runs) or on **Run now**; compares with the previous run; with Auto mode on it also sends qualifying jobs to JobBoard (via `/api/internal/daily-run`, callable only by the app's own scheduler) |
| Daily search report e-mail | **SIMULATED** — written and stored on `/reports`, not sent (no mail server configured) |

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

## Data provenance

The offers are **real public data**, prepared by the offline Python pipeline in [`pipeline/`](pipeline/README.md)
(its output, incl. 57 MB of raw HTML, stays out of git). It produced `data/board_offers.json.gz`, and re-running its
analysis steps on the snapshot reproduces that file exactly:

| Step | What happened | Result |
|---|---|---|
| Scrape | profesia.sk listings (IT, internship, technology categories), robots.txt-allowed URLs only, 1 request/s, resumable; recruiter names, e-mails and phones stripped | 1 308 offers, 28 Nov 2026 |
| Filter | IT roles located in Slovakia | **1 018 offers**, 210 junior-friendly |
| Extract | GLM-5.3 (Perun) lists must / nice-to-have skills and languages, **each with a verbatim quote**; code keeps a skill only when the quote is found in the offer | 11 425 skills, ~1.5k tokens per offer, ~2.6M tokens total |
| Flags | rules over the whole market: "junior but 2+ years" (43 of 210 junior offers), "requirement overload" (> P90 must-haves), and others; each flag carries its evidence | 665 offers flagged, 314 with a flag shown in the app (517 salary-vs-market flags are hidden as too noisy; 10 "junior but 2+ years" flags without the offer's own words are not shown) |

What this means for the numbers in the app: **counts are measured** on this snapshot (one portal, one date). Offers
that name no concrete technology get no skills and show "not enough data to score"; nothing is inferred.
Profesia forbids automated applications, so applications go to **JobBoard**, our mock portal, instead.
