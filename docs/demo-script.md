# Demo script (about 4 minutes)

For whoever presents Direct Line live or records the demo video. Each step: what to click, what to say, and which
judging criterion it answers (completeness 35 %, code quality 25 %, innovation 20 %, demo evidence 20 %).

## Before you start
- `cd web && npm run dev`, open http://localhost:3000. With `PERUN_APP_KEY` in `web/.env.local` the AI parts are
  live; without it the app still runs (template resume, file-only import), so the demo cannot fail on the network.
- Reset to a clean start: **Load demo profile** on `/onboarding?step=1` replaces any previous data.
- Backup plan: `npm run e2e` runs the same journey headless in about 15 s and prints a ✓ per step.

## 1. The problem (20 s)
"A junior sends dozens of applications. Each one takes 10–30 minutes: read the offer, check what fits, rewrite the
CV, write a letter. Tools that automate this let the AI invent skills. One invented line about MySQL fails the
interview."

## 2. Profile with evidence (60 s), innovation
- `/onboarding?step=1` → **Load demo profile** (SIMULATED candidate Alex Kovac).
- `/onboarding/import/sessions` → **Use demo sessions**. On the review step, point at the Codex card:
  *"The AI wrote this Dockerfile"* has the **AI generated** badge and the interview warning.
  Say: "A file in a repo proves nothing about who wrote it. We ask, and *I ran / debugged it* becomes a partial
  match, not a claim."
- `/experience`: statuses Verified / Partial / Needs review / No experience, each with its source.

## 3. Jobs that explain themselves (50 s), completeness
- `/jobs`: 1 018 real offers (profesia.sk snapshot), ranked by a 0–100 score from deterministic rules.
- Open the top job. **Requirements**: each one is quoted verbatim from the offer, with a status, e.g.
  "SQL, Partial match via PostgreSQL". **Reality check**: "Marked junior, but asks for 2+ years". Flags warn and
  never hide a job.

## 4. What to learn, or what to verify (30 s), innovation
- `/skills`: "Python: 4 of 8 jobs mention it, +12 estimated." Click **CI/CD**: *"You may already have this.
  Verifying takes minutes; learning takes weeks."* There is a workflow file in the repo, not yet confirmed.

## 5. Resume without a single unverified line (50 s), the core
- Job detail → **Create resume** → **Generate resume**.
- Point at the green line **"0 unverified claims · N lines traced to your sources"**, then **Show evidence**: each
  line has its source. Docker (marked *no experience*) appears nowhere. The cover letter is in Slovak, because the
  offer is.
- Try to cheat: in the **Professional summary** box add "I configured Docker containers for the API." and click
  **Save**. The claim check removes it: *"Docker is not verified in your profile"*. (Asking **Edit with AI** to add
  Docker also fails, because the model only gets verified facts, so it has nothing to cite.)
- **Download PDF**.

## 6. Send, track, measure (30 s), demo evidence
- **Approve & send to JobBoard** → the PDF goes to our mock portal over its HTTP API (Profesia forbids bots, so
  this is the integration a real portal would have to agree to).
- `/applications` → **Simulate employer replies** (labelled SIMULATED).
- `/receipt`: every number is labelled **measured** or **estimated**; the manual baseline is a range, not an
  invented figure.

## 7. Close (10 s), code quality
"Deterministic scoring, every AI output checked by code, 189 unit tests, an end-to-end browser test, and a table
of what is real, mocked or simulated in the README."
