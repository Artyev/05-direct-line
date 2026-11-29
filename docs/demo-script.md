# JobMaxxer demo, slide by slide

For whoever presents the JobMaxxer pitch live or records it. Each slide lists what to show in the app and what to
say. The whole demo takes about 6 minutes.

## The deck with demo slides (16 slides)
`JobMaxxer - Glass Pitch (demo).pptx` (team workspace, not in the repo) is the 8-slide pitch plus 8 slides in the same
style; speaker notes are on every new slide. The sections below keep the numbering of the original 8 slides.

| Demo deck | Content | Time | Priority |
|---|---|---|---|
| 1–4 | Title, the student, the work adds up, every vacancy needs a different CV | 1.5 min | key |
| 5 | How students cope today: manual portals, ChatGPT copy-paste, DIY AI agents; the mentors' Profesia point | 40 s | key |
| 6–7 | How we solve it, one verified profile powers the search | 1 min | key |
| 8 | Before → after: from manual search to a search that runs itself | 40 s | key |
| 9–12 | Live demo 1–4: profile/interview, job explained, CV with zero unverified claims, daily search. Screenshots are the fallback if the live demo fails | 3 min | key |
| 13–14 | Skill gaps, weekly goals, inbox, learning from past applications | 1 min | optional: one sentence when short on time |
| 15 | Hassle Receipt (manual steps, active time, re-entry, review; each figure measured / estimated / simulated) | 40 s | key (required by the brief) |
| 16 | What is real, simulated and human; non-ideal cases; mentor feedback | 30 s | key |

Show live: the interview (Kubernetes: "the AI wrote it, I only ran it" → partial), one job detail, Generate resume +
the Docker claim check, Run now → report. Everything else is mentioned, not clicked.

## Before you start (2 minutes, off stage)
1. `cd web && npm run dev`, then open http://localhost:3000. `PERUN_APP_KEY` in `web/.env.local` turns on the AI parts
   (the interview's free-text answers and the resume wording). Without the key everything still runs: the buttons, a
   template resume, imports read from files only.
2. On `/onboarding?step=1` click **Load demo profile** and confirm. You get Alex Kovac (SIMULATED) with three
   weeks of history: 7 applications, employer emails, weekly goals, and open import findings for the interview.
   Clicking it again resets the demo.
3. Fallback: `npm run e2e` walks the whole journey headless in about 20 s and prints a ✓ for each step.

## Slide 1 — JobMaxxer
Show the first screen (`/onboarding`): the "JobMaxxer by Direct Line" mark and the tagline "A better way to apply for
your first job in IT.", in the same glass look as the slides.
Say: "We're Direct Line, and this is JobMaxxer: a better way to apply for your first job in IT."

## Slide 2 — An IT student with work to show
`/experience`: Alex's skills, each with its source (resume, GitHub, a Claude Code or Codex session) and a status.
Say: "The student already has coursework, side projects and repositories. JobMaxxer turns that work into evidence."

## Slide 3 — The work adds up
Open `/receipt` (not in the menu; type the URL), top row: **10–30 min** per application (team estimate), **102 days** to a first offer (Huntr Q3 2026,
667 users), **10–100 hours** over a search (illustrative: 60–200 applications). Each number shows its label and
source.

## Slide 4 — Every vacancy needs a different CV
`/jobs` → open the top job. Every requirement shows the offer's own words and a status (Verified /
Partly verified / Not confirmed). The Reality check flags "junior, but asks for 2+ years".
Say: "Finding the requirements and proof of experience is the slow part. Here it is done for every offer."

## Slide 5 — Start with what the student can do
(Transition.) Stay on `/experience` or go straight to the next step.

## Slide 6 — One verified profile powers the search
1. **Scan repos and chat history**: on `/onboarding/import/sessions`, click **Use demo sessions**. Point at the card
   with the **AI generated** badge. A Git import (a public GitHub URL) also adds the repository as an unverified
   project on Profile → Experience → Projects ("skills, technologies, and projects").
2. **One-time skills interview**: `/interview` → **Start the interview**. The first question shows its evidence.
   Answer it in free text, e.g. *"The AI wrote the manifest, I only ran it locally."* It is saved as **partial**,
   never verified, and the reply says what was saved. Click **Undo** to show nothing is final.
   Say: "A tool appearing in AI-assisted code is only a clue. We ask what *you* did."
3. **Keep it current in chat**: switch to "Add or correct a skill", type *"add React, I built the frontend of my
   diploma project myself"* → a confirmation card → **Confirm**.
4. **Tailor the CV**: open a job → **Tailor resume for this job** → **Generate resume**.
   - "0 unverified claims · N lines traced to your sources"; **Show evidence** displays the source of each line.
   - "Left out for this job: Image classifier, Route planner" shows that unrelated ML work stays out.
   - The cover letter is in Slovak for a Slovak offer.
   - "From your past applications" under the job picker brings slide 8's "what to try next" into the next draft.
   - Optional: type "I configured Docker containers" into the summary and click **Save**. It is removed with "Docker
     is not verified in your profile".
5. **Rank and apply**: **Approve & send to JobBoard** (our mock portal, real HTTP API). Mention auto-apply:
   **Preferences** (sidebar) → *Send automatically when the match is high enough* (the demo threshold is 90).
6. **Collect every day**: the line under the Jobs header shows "Daily search runs at 20:00 · last report …". After verifying a skill in the
   interview, click **Run now** → the report says "N moved up" and lists which jobs climbed and from what score
   (Jobs → **Daily reports** tab; the e-mail is SIMULATED: stored, not sent).

## Slide 7 — Build skills and track replies
- **Skill gaps** `/skills`: "Python: 4 of 8 jobs mention it, about +12 points (estimated)". Click **CI/CD**: *"You may
  already have this. Verifying it takes minutes; learning it takes weeks."*
- **Weekly goals** `/goals`: practice a skill / extend a project ("Containerise Partner API…") / build from scratch.
  Marking a goal done does not verify a skill; the proof is a re-import or the interview.
- **Email integration** `/applications`: "Email connected · last synced …" with the SIMULATED demo inbox note. Click **Sync** = one simulated
  week; emails are matched to applications. Show **Needs your confirmation**: the email names the employer but not the
  role, so the student decides.

## Slide 8 — Learn from past applications
On `/applications`, select an application. The right panel reads like the slide:
1. **What was sent**: role, CV version, highlighted project, skills, letter language.
2. **What happened**: the timeline with the matched emails.
3. **What to try next**: *"Led with Partner API: 2 of 5 got an interview · led with something else: 0 of 2."*
   This is correlation in the student's own history, with counts.

**Opt-in** (also in Preferences → Privacy): **Turn on sharing** shows group insights from a SIMULATED cohort of 40 students, with n for every number.
The first insight answers the speaker note's question: *which project to feature for a similar role*.

Close: "Deterministic scoring, every AI output checked by code, 310 unit tests and a 15-step end-to-end browser test, and
everything simulated is labelled."
