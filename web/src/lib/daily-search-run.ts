// One daily search run: re-score the offers for the current profile, compare with the previous run, write the report
// e-mail and store it. Runs WITHOUT a request scope (the scheduler calls it from a timer), so it uses the *Now readers.
// The report e-mail is SIMULATED: stored and shown in the app, not sent (no mail server is configured).
import { countAwaitingReplyNow } from "./applications";
import { buildReport, diffRuns, type AutoSendSummary, type ScoredJob } from "./daily-search";
import { analyzeGaps, topGap } from "./gaps";
import { OFFERS_SNAPSHOT } from "./job-display";
import { searchJobsNow } from "./jobs";
import { getProfileNow } from "./profile";
import { insertSearchRun, latestRunState } from "./search-runs";

export type RunResult = { ok: true; runId: number; subject: string } | { ok: false; error: string };

const TOP_IN_REPORT = 5;

/** A second "Run now" within this window returns the run that just finished (double clicks, retried requests). */
export const RERUN_GUARD_MS = 30_000;

/** Base URL used in the report's link; DL_APP_URL in .env.local overrides the local default. */
const appUrl = () =>
  (process.env.DL_APP_URL?.trim() || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, "");

export function runDailySearch(
  trigger: "schedule" | "manual",
  now = new Date(),
  autoSend: AutoSendSummary | null = null,
): RunResult {
  const profile = getProfileNow();
  if (!profile) return { ok: false, error: "Create your profile first — the search runs for your profile." };

  const previous = latestRunState();
  // A double click returns the run that just finished — unless Auto mode acted now, which must get its own report.
  const autoActed = Boolean(autoSend && (autoSend.sent.length > 0 || autoSend.failed.length > 0));
  if (trigger === "manual" && !autoActed && previous && now.getTime() - new Date(previous.runAt).getTime() < RERUN_GUARD_MS) {
    return { ok: true, runId: previous.id, subject: previous.subject };
  }

  const search = searchJobsNow(profile);
  const current: ScoredJob[] = search.items.map((job) => ({
    id: job.id,
    title: job.title,
    employer: job.employer,
    score: job.score,
  }));
  const diff = diffRuns(current, previous?.scores ?? null);
  const gap = topGap(analyzeGaps(search.gapOffers, profile));

  const report = buildReport({
    name: profile.name,
    email: profile.email || "(no e-mail in your profile)",
    runAt: now,
    trigger,
    total: search.total,
    top: current.filter((job) => job.score !== null).slice(0, TOP_IN_REPORT),
    diff,
    topGap: gap ? { name: gap.name, demand: gap.demand, avgScoreGain: gap.avgScoreGain } : null,
    awaitingReplies: countAwaitingReplyNow(),
    snapshotDate: OFFERS_SNAPSHOT,
    appUrl: appUrl(),
    autoSend,
  });

  const runId = insertSearchRun({
    runAt: now.toISOString(),
    trigger,
    total: search.total,
    added: diff.firstRun ? 0 : diff.added.length,
    movedUp: diff.movedUp.length,
    scores: Object.fromEntries(current.map((job) => [job.id, job.score])),
    report,
  });
  return { ok: true, runId, subject: report.subject };
}
