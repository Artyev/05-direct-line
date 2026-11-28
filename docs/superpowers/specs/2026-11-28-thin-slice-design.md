# Direct Line thin slice — design (2026-11-28)

Sources: FigJam board (flows "Первый вход", "Регулярный поиск", "Отклик и история", tests T01–T24, Reality check),
Figma design (screens Dashboard, Job, Reality check, Skill gaps, Resume, Experience, Applications, Onboarding),
`CLAUDE.md` architecture decisions.

## Intent
An IT junior in Slovakia spends 16–50 h on a job search: reading offers, comparing them with their own skills,
rewriting the CV for each one. Direct Line removes that routine. Every claim in a CV is backed by evidence, every
offer requirement is shown with a verbatim quote and its status against the profile, and nothing is sent without
the person approving it. Deadline: Devpost submission Sun 29 Nov 12:00.

## Goals
- A working end-to-end path in one Next.js app: profile → scored real offers → skill gaps → CV + letter from
  verified facts → Approve & send to the JobBoard mock API → applications → Hassle Receipt.
- Judging: completeness 35 %, code quality 25 % (see CLAUDE.md rules), innovation 20 %, demo evidence 20 %.

## Non-goals
- Real user accounts or OAuth (single SIMULATED demo candidate "Alex Kovac").
- Real email inbox matching (employer replies are SIMULATED and labelled).
- Real sending to Profesia (forbidden by its robots.txt; the mock JobBoard is the integration point).

## Anti-goals (a failure even if it runs)
- An unverified claim in a generated CV (the "MySQL written by AI" case).
- Treating "not confirmed" (`missing`) the same as "candidate says no experience" (`no_experience`).
- Hiding offers because of flags or a low score.
- Unlabelled mock or simulated data.

## Approaches considered (how the code gets written)
- A. Claude subagents write the code. Fastest and most reliable, but uses Claude usage limits quickly.
- **B. DeepSeek-V4.1-flash on Perun writes the code through the workspace harness `agent/ds.py` (chosen by the
  user).** Claude writes each task spec, reviews the final diff and sends fix rounds. Saves Claude limits. The
  harness already handles DeepSeek thinking loops (streaming watchdog + retry escalation) and re-runs
  typegen/tsc/eslint/vitest after every round.
- C. Mixed (DeepSeek for logic, Claude for UI). Rejected by the user.

## Decided
- The user journey starts at the profile (user, 2026-11-28). The person connects Git history, uploads local Claude
  Code / Codex session history, or skips both and adds skills by hand. Those skills feed the score for every
  offer, the skill recommendations, and the CV for each offer.
- Imports are **real, with demo fixtures** (user choice A). Git means a public GitHub repo by URL (GitHub REST API,
  no OAuth) or `git log` of a local folder. Claude Code / Codex history means uploaded session `.jsonl` files.
  Synthetic demo files live in the repo so the demo works offline. The LLM proposes skills with a verbatim quote
  from the source. The person confirms what they did personally, and "AI generated it" is stored apart from
  "I did it".
- Offers are the committed snapshot (real profesia.sk data, 28 Nov). No live search.
- The profile starts empty. The SIMULATED demo candidate (Alex Kovac) loads only through a "Load demo profile"
  button.
- Roadmap, one branch + one PR per step, merged to `main`, branch deleted (order approved by the user):
  1 engine: profile storage, skill statuses, matching, gaps (`agent/tasks/01-engine`) · 2 profile + onboarding +
  imports (manual skills, Git, Claude/Codex sessions, verify contribution) · 3 Jobs + Job detail with score, quotes
  and reality check · 4 Skill recommendations · 5 CV per offer + cover letter + PDF (verified facts only) ·
  6 if time is left: applications via the JobBoard API + Hassle Receipt · README, demo script, e2e at the end.
- Matching and gaps are deterministic code (`lib/matching.ts`, `lib/gaps.ts`). The LLM (GLM-5.3-flash, low) only
  extracts data and drafts text, and code verifies its claims.
- UI follows the Figma screens. The fonts are IBM Plex Sans / Mono inside the app, and JobBoard keeps its own look.
- PRs: GitHub does not allow approving your own PR, so Claude leaves a review comment (what was checked, the
  lint/build/test results) and merges.
- If Claude's limits run out, switch accounts via `agent/claude-failover` (terminal) or `/login` (VS Code). The
  state is kept in `agent/HANDOVER.md` after every milestone.

## Left to the builder
Component structure, exact copy and styling details within the Figma screens, and test fixtures beyond the
FigJam cases named in each task spec.
