# Direct Line thin slice: implementation plan

> **Execution (chosen by the user):** DeepSeek-V4.1-flash writes the code through the workspace harness
> `agent/ds.py` (outside the repo). Claude writes each task spec (`agent/tasks/NN-*/task.md`), reviews the
> final diff, and sends fix rounds (`ds.py review`). One branch and one PR per step, merged into `main`.

**Goal:** an end-to-end path. Profile (import or manual) → scored real offers → skill recommendations → CV per
offer from verified facts.

**Architecture:** one Next.js 16 app in `web/`. SQLite via `node:sqlite` holds offers (seeded) and the candidate
profile. Matching and gaps are pure deterministic modules. The LLM (GLM-5.3-flash, low) only extracts and drafts,
and code verifies the result.

**Spec:** [../specs/2026-11-28-thin-slice-design.md](../specs/2026-11-28-thin-slice-design.md)

## Global constraints
- Code-quality rules from `CLAUDE.md`: validate every external input, add error/empty/loading states, label mocks
  in code AND in the UI, put secrets only in `web/.env.local`, keep tests next to the logic.
- No new npm dependencies unless the task spec allows them. No native deps.
- `missing` (not confirmed) ≠ `no_experience` (the candidate denied it). Flags warn and never hide an offer.
- A generated CV contains only facts whose status is `verified` (or `partial`, with the limited wording).

## Review focus (checked by the lead on every diff)
1. Empty profile (no skills): every page still renders, scores are 0 or "not enough data", and no crash.
2. Offer without requirements → `score: null`, shown as "Not enough data", never as an invented number.
3. LLM output that is malformed or quotes text not found in the source → rejected with a clear error.
4. Uploaded file that is not a valid session / CV, or a GitHub repo that cannot be reached → clear message, no
   500.
5. Case and alias differences in skill names ("JIRA"/"Jira", "Postgres"/"PostgreSQL").

## Steps
| # | Branch | Harness task | Deliverable | Verified by |
|---|--------|--------------|-------------|-------------|
| 1 | `feature/engine` | `01-engine` | `lib/skills.ts`, `lib/profile.ts`, `lib/profile-input.ts`, `lib/demo-profile.ts`, `lib/matching.ts`, `lib/gaps.ts`, `lib/jobs.ts` + tests (FigJam T10, T11, T12, T14) | `npm test`, `tsc`, `eslint`, `next build` |
| 2 | `feature/profile-import` | `02-profile` | App shell, onboarding, My experience: manual skills, Git import (GitHub URL / local folder), Claude Code / Codex session upload, LLM skill proposals with source quotes, contribution confirmation; demo fixtures in `data/demo/` | tests + headless browser run (T01–T05) |
| 3 | `feature/jobs` | `03-jobs` | `/jobs` list with score + filters, `/jobs/[id]` with requirement statuses, quotes, reality check | tests + browser (T06, T09, T11, T13) |
| 4 | `feature/skill-gaps` | `04-gaps` | `/skills`: the skill that opens the most offers, score gain, offers that mention it | tests + browser (T12) |
| 5 | `feature/resume` | `05-resume` | CV per offer from verified facts (+ cover letter), source per line, PDF export | tests + browser (T15–T18) |
| 6 | `feature/applications` | `06-apply` | if time is left: send via the JobBoard API, application history, Hassle Receipt | tests + browser (T19, T23) |
| 7 | `chore/demo` | — | README routes, real/mock table, demo script | lead runs the demo path |

The spec for each step is written right before that step starts, so it can use what the previous step actually
produced.

## Per-step loop
1. `git switch main && git pull && git switch -c <branch>`
2. `agent/ds.py run agent/tasks/<task>`: DeepSeek writes files, and the harness runs typegen, tsc, eslint and
   vitest, then loops until they are green.
3. Lead reviews the full diff against the task spec and the review focus above, then `ds.py review` until clean.
4. Lead runs `npm run lint && npm test && npm run build` in `web/` (and a browser check for UI steps).
5. Commit, push, `gh pr create`, review comment with the verification output, `gh pr merge --merge
   --delete-branch`.
6. Update `agent/HANDOVER.md` (pipeline state) and `CLAUDE.md` (new architecture decisions).
