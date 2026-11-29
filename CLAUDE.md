# Direct Line — project notes for Claude Code

Evidence-based job applications for IT juniors in Slovakia (DTIT Hackathon 2026, Challenge 5 "Make It Disappear").
Setup and run instructions: [README.md](README.md). Next.js specifics for agents: [web/AGENTS.md](web/AGENTS.md).

- Hackathon page: https://dtit-hackathon-2026.devpost.com/
- FigJam (flows, ideas): https://www.figma.com/board/lTfKmzxtSgeILEfNl3dbin/Direct-Line?node-id=0-1&p=f&t=bIipivjwZPwaU30Q-0
- Figma design (screens): https://www.figma.com/proto/zOr8btg1sLuGNhSHb1uYvx/Direct-Line---design?node-id=4-16&scaling=scale-down&starting-point-node-id=4%3A16&t=LSdDZifZgJMPce1B-1

Record every new architecture decision in this file (section below), with the date.

## Repository layout
- `web/` — one Next.js app: the JobBoard mock portal now (`/board`, API `/api/board/*`), the Direct Line app later.
- `data/board_offers.json.gz` — committed seed for the portal; `data/directline.db` is created from it at runtime (git-ignored).
- `pipeline/` — the data pipeline (scraper + LLM extraction + market stats + export); its output goes to the
  git-ignored `pipeline/data/`, and `export_board_data.py` writes the seed `data/board_offers.json.gz`.

## Code quality rules (judging criterion, 25% — always apply)
Deck slide 4: "Is the implementation understandable and runnable? Are the UI and logic connected, errors handled, setup documented and mock components clearly identified?"
- Small modules with clear names; no dead code or template leftovers; lint + build + tests green before handing over.
- Validate every external input (form, API body, LLM output, seed file) and answer with a clear error, never a crash; every page has error/empty/loading states.
- Setup documented in the README (one command path to run); real / mock / simulated table kept up to date.
- Mocks and simulated data labelled in code comments AND in the UI.
- Logic covered by tests (`npm test` in `web/`).
- Secrets only in `web/.env.local` (git-ignored); every new env variable goes into `web/.env.example`.

## Architecture decisions
- **Market data (pipeline outside the repo 2026-11-28, in `pipeline/` since 2026-11-29):** real snapshot of profesia.sk IT category (~1100 offers) → `scrape_profesia.py` (1 req/s, robots-allowed URLs, resumable, contact persons/e-mails/phones stripped) → `extract_requirements.py` (GLM-5.3 low, per-skill verbatim quote verified by code = `evidence_ok`) → `analyze_market.py` → `market_stats.json` (+ `offer_skills` map so the app computes "learn X → +N offers" per user without LLM). Counts labelled *measured*, salary conversions *estimated*. Raw HTML never committed. Cost ≈1.5k tokens/offer, ~1–2 s.
- Snapshot 2026-11-28: 1308 offers scraped (IT + internship-staz + technika-rozvoj) → 1018 IT roles in SK, 210 junior/graduate; 2.6M tokens, ~12 min at 6 workers. Stats report `n` + 95% Wilson CI, slices n<10 suppressed, salary median only n≥5. Skill name aliases live in `analyze_market.py` (ALIASES).
- Perun team app key limit observed: **120 requests/min** (HTTP 429) — 6 workers at ~110 offers/min is the ceiling.
- **Offer reality check (idea 3, chosen 2026-11-28):** code-computed flags per offer with evidence (`flag_offers.py` → `offer_flags.json`, prototype). Kept: junior-but-2+years (43/210), requirement overload (>P90 must-skills). Salary-vs-market too noisy (517 hits) — tighten or drop. Flags warn, never hide. Figma: screen "02b · Job · Reality check"; FigJam: section "Проверка вакансий".
- **Mock job portal (mentor advice, 2026-11-28):** Profesia forbids automated CV sending → don't bypass, build own small mock portal (own name/design, NOT a Profesia look-alike, banner "Simulated job portal — no real applications are sent"). 3 screens: offer list, offer detail, Apply. Real public offer data (snapshot 28.11, contacts already stripped); candidate, applications and employer replies synthetic + labelled SIMULATED. Portal exposes an apply API; Direct Line calls it (= the integration a real portal would have to agree to).
- **Sending applications:** default *Review* mode — one-click "Approve & send" (CV + motivation letter). Optional *Auto* mode in profile: send when match score ≥ threshold (0–100). Mentors proposed both.
- **Stack (2026-11-28):** one Next.js (App Router, TypeScript) app in `web/` holding the mock portal now and Direct Line later (route `/board`, API `/api/board/*`); SQLite via Node 22 built-in `node:sqlite` (no native deps). Python stays for the data pipeline; the web app seeds SQLite itself from `data/board_offers.json.gz`.
- **JobBoard implemented (2026-11-28):** `web/src/app/board/*` (list with keyword/city/junior filters, offer detail, apply form via Server Action + `useActionState`, confirmation `/board/applications/[id]`), API `web/src/app/api/board/applications/route.ts`, data layer `web/src/lib/board.ts`. DB `data/directline.db` (git-ignored) is created by `web/src/lib/db.ts` from the committed seed `data/board_offers.json.gz` (1.8 MB); offers reload when the seed file changes, `board_applications` kept. Next 16 + cacheComponents: every SQLite read calls `await connection()` and `app/board/loading.tsx` provides the Suspense boundary. 201/1018 offers use company-branded templates → `description_text` fallback. Verified end-to-end with headless Chromium (playwright-core).
- **Inbox + application history (workstream C, 2026-11-29):** "Connect email (demo)" on `/applications` connects a
  SIMULATED inbox (no mailbox is read; real version = read-only Gmail/Outlook). Rule-based matcher (`lib/email-match.ts`):
  employer words + role words → only *exact* matches change a status; *likely* ones wait for the student's confirmation.
  Every send stores a snapshot (CV version = snapshots + 1, highlighted = first project) in `recordSent`'s transaction.
  "What to try next" = 3 explicit rules over the student's own history (n ≥ 2 per group, correlation wording).
  Opt-in group insights use a hard-coded SIMULATED cohort of 40 students.
- Dev machine has little free disk (~3 GB) — keep raw data compressed and out of the repo.
- **Weekly goals + CV relevance (2026-11-29, workstream D):** `/goals` proposes practice / extend / build goals by
  code (`lib/weekly-goals.ts`, rule table, deterministic ids per week); suggestions are never written while rendering,
  a `weekly_goals` row appears only when the person accepts/skips/finishes one, and "done" never verifies a skill.
  The resume keeps only projects whose text or linked skills (skill source names the repo) cover the job's
  requirement keys as whole words incl. IMPLIES (`lib/resume-relevance.ts`), max 3, at least 1; the rest are listed
  as "Left out for this job" and never reach the LLM.
- **Skills interview `/interview` (2026-11-29, workstream B):** hybrid — code picks and orders the questions (open
  proposals + needs_review skills, by job demand, AI-generated first); quick replies map to decisions without the LLM;
  free text → GLM-5.3 → `validateClassification` (denial rule: "AI wrote it"/"never"/"didn't" can never be *verified*;
  with an own action "I ran…" at most *partial*, otherwise *no_experience*). One follow-up on an unclear answer, then the
  item stays open. The transcript (`interview_messages`) IS the chat state; every save stores a before-snapshot so Undo
  restores it transactionally. "Keep it current" updates need the skill name verbatim in the text and a Confirm click.

## Perun models (benchmark 2026-11-28)
API: OpenAI-compatible, `https://api.telit-hackathon2026.com/v1`; keys go to `web/.env.local` (template: `web/.env.example`), never commit them.
- **Code writing:** `deepseek-v4.1-flash` with thinking on + `repetition_penalty: 1.05` — 100% first try on hard task, cleanest code.
- **In-app LLM tasks** (CV extraction, matching, Slovak letters): `glm-5.3-flash` + `reasoning_effort: low` — best Slovak, verbatim evidence, honest gaps.
- **Bulk/fast only:** `gpt-oss-120b` (0.5× budget, ~10× faster; weak on complex code).
- Gotchas: DeepSeek thinking without repetition_penalty degenerates into repetition loops until max_tokens (empty `content`); `reasoning_effort: medium` → HTTP 400. Always check `content` is non-empty.
- **DeepSeek thinking loops still happen WITH `repetition_penalty: 1.05` (seen 2026-11-28):** intermittently — the
  same prompt answered in 23 s on one call and hung >10 min on another (non-streaming request just waits until
  max_tokens). Fix used in the dev harness (`agent/ds.py`): **always stream** (`stream: true`) and run a watchdog —
  abort when reasoning > 120k chars, the answer takes > 15 min, no token arrives for 120 s, or the last 200 chars
  already occur 3× in the last 6k chars (repetition loop); then retry with escalation: thinking + penalty 1.05 →
  again → thinking + penalty 1.1 → thinking off. Healthy code answers: 10–50 s, 5–40k chars of reasoning.
  Apply the same pattern to any in-app LLM call that can think (timeouts + non-empty check + retry).
- When DeepSeek fixes failing checks it often rewrites the whole file and can introduce a new regression
  (seen: fixing a lint error re-broke a formatting rule). The harness therefore re-runs all checks after every
  round and loops until green; the lead's review always reads the final diff, never just the notes.
- **Fix rounds go to the lead, not DeepSeek (2026-11-28, step 1):** sending a 5-point review back to DeepSeek
  ended with 13 rewritten files and 10 failing tests after 5 rounds. The harness logs every round, so the green
  state was replayed from `rounds/01–05-response.txt`. Since then DeepSeek writes the first draft and the lead
  applies small review fixes by hand.

## Build log (2026-11-28/29, thin slice — see docs/superpowers/specs + plans)
- Journey starts at the profile: imports (public GitHub REST, local git only in dev or with DL_ALLOW_LOCAL_REPO=1,
  Claude Code / Codex .jsonl, CV PDF via unpdf) → LLM proposals with verbatim quotes checked by code
  (`quoteOccurs`) → the person decides verified / partial / no experience. `correctActor` overrides the LLM:
  a request to the AI is an AI action, and commits without a known author are *unclear*.
- Resume: code picks facts (verified/partial only, public links only) → GLM drafts → `checkDraft` removes untraceable
  lines, unverified skills, non-public links and leaked fact ids. The template draft is used when the LLM is unavailable.
  PDF: pdf-lib + bundled Noto Sans (standard fonts cannot encode Slovak letters).
- Gaps ranking: skills below max(2, 10 % of the result) demand rank last; then total gain = avg gain × demand.
- Applications go to the JobBoard mock API over HTTP; the duplicate check runs before the call; replies are SIMULATED,
  one deterministic "week" per click. `resetProfile` wipes all of the person's data (FigJam T22).
- Next 16 gotchas: any data read in a layout or root page, and any `usePathname` component, must render inside
  `<Suspense>`; a stale dev cache produces fake hydration / "not a function" errors, so restart `next dev`.
- Process: steps 1–6 were drafted by DeepSeek through the harness and reviewed/fixed by Claude. DeepSeek's fix rounds
  were reverted twice (rewrites broke working code). From 2026-11-29 01:15 Claude owns the code (user decision).
- Verification: `npm test` (unit), `npm run e2e` (15-step journey in headless Chromium; passes with and without
  PERUN_APP_KEY).
- **JobMaxxer pitch (2026-11-29, user decisions):** product renamed JobMaxxer (team = Direct Line); the deck's dark glass
  theme comes from `.theme-glass` in globals.css, which remaps the Tailwind v4 palette (also `bg-white/*`), so pages
  need no per-page styling. "Load demo profile" = `lib/demo-story.ts`: the SIMULATED student plus 3 weeks of history
  (7 applications with snapshots, matched demo emails, one email waiting for confirmation, weekly goals, open import
  findings for the interview); no LLM and no network. The demo walkthrough follows the slides: docs/demo-script.md.
- Turbopack does not follow a `node_modules` symlink that points outside the project, so builds in worktrees fail;
  build and run in the main checkout. After CSS changes a stale Turbopack cache can keep the old CSS: remove `.next`.
- **Daily search (2026-11-29, FigJam T07, user request):** `instrumentation.ts` starts an in-process scheduler with the
  Node server; every minute it checks `isRunDue` (setting `search_time`, default 20:00; `search_enabled`), and a run
  re-scores the snapshot for the profile, diffs against the previous run's stored scores ("N new, M moved up") and
  stores a report e-mail in `search_runs` (SIMULATED: shown on `/reports`, never sent). Runs happen outside a request,
  so `searchJobsNow` / `getProfileNow` exist next to the request-scoped readers. Run now within 30 s returns the last run.
- **Hassle Receipt per the brief goes into the pitch deck, not the prototype (user decision 2026-11-29).** Devpost
  rules from Slack: title `<challenge> - <team>`, all members listed, public repo linked, final deadline Sun 12:00.
- **UX simplification (2026-11-29 night, user asked for a less overloaded, user-friendly app; decided by Claude
  while the user slept):** sidebar = 5 sections (Jobs, Skills, Profile, Resume, Applications) + Preferences (Resume later removed, see below); related
  pages are tabs under the header (`components/nav.ts` → `SectionTabs`). `/preferences` is the single home for
  About you + search + apply mode + daily search + privacy; saving stays there (onboarding continues to `/jobs`) — it
  used to jump to My experience. One primary action per view; the skills interview is the main way to confirm
  findings (cards are optional); status labels Verified / Partly verified / To review / No experience / Not confirmed.
  Import pages stay at `/onboarding/import/*` with `?from=app` (back link + continue to `/interview`).
- **Resume has no menu entry (2026-11-29, user decision):** a resume is always tailored to one job, so the sidebar
  is Jobs, Skills, Profile, Applications + Preferences. `/resume?offer=` opens from the job ("Tailor resume for this
  job") or from an application; it belongs to Jobs (`pages` in `components/nav.ts`, breadcrumb "Jobs › Tailored
  resume") and without a known job redirects to `/jobs`. The job picker on the page was removed.
- **Resume guidelines (2026-11-29, user request):** the resume prompt follows rules distilled from Harvard FAS
  "AI for Resumes and Cover Letters", MIT CAPD "Sample resumes" + "Using AI for your resume and CV", and Europass
  "Create your Europass CV" (`lib/resume-guidelines.ts`, each rule with URL + short verbatim quote; pages are not
  fetched at runtime). 4 rules are guaranteed by code (facts only, claim check, relevance filter, skills list), 6 go
  into the prompt; the model returns `guidelines` ids (required, first JSON key — without that GLM omitted them),
  unknown ids are dropped. `/resume` lists them with source links; AI ones are labelled "as it reports".
- **Pipeline moved into the repo (2026-11-29, user decision):** `market/` → `pipeline/` for reproducibility
  (judging: "understandable and runnable"); `pipeline/data/` git-ignored, keys via `pipeline/.env` (template
  `.env.example`). The snapshot date now comes from `listing.json`, not today. Steps 3–5 reproduce the committed seed
  exactly. The workspace keeps a `market` symlink to `pipeline/`.
- **App matches the pitch deck (2026-11-29, user decision: adapt the app, not the slides):**
  - Auto mode really sends: a due daily search (and Run now) sends every new job ≥ threshold, max 5 per run, and the
    report lists them. Drafting/sending need a request scope, so the scheduler POSTs `/api/internal/daily-run` on
    127.0.0.1:$PORT with a per-process key (`lib/internal-key.ts`); shared logic in `lib/auto-send-run.ts`.
  - Claim check knows ~1 000 market skill names (`marketSkillNames`, exact case; plain words ignored at a sentence
    start), plurals, the headline, and "N years" not stated in a fact; confirmed names, words in fact texts and the
    job's own title/employer in sentences about the application are not claims. `/receipt` re-checks every sent
    resume (`lib/claim-recheck.ts`) instead of a hard-coded 0.
  - "Junior but 2+ years" is shown only with the offer's quote; computed flag evidence is not shown in quotes.
  - SIMULATED tags on Interview / Offer / Rejected statuses and in the demo top bar; resume badge says AI or template.
- **Logic audit fixes (2026-11-29):** import buttons 404'd (`/import/*`); re-imports duplicated open proposals;
  auto-send trusted posted ids (now recomputed on the server, `lib/auto-send.ts`); forms lost input after a
  validation error (actions echo `values`); interview Undo refused when the skill changed after that answer;
  the daily report counts jobs that left the search.
