// Daily search (FigJam: "once a day at 20:00, or run it now" → "search report by email"). Pure logic:
// when a run is due, what changed since the previous run, and the report e-mail text.
// No database, no Next.js — unit-tested in daily-search.test.ts. The run itself lives in daily-search-run.ts.

export const DEFAULT_SEARCH_TIME = "20:00";

/** "HH:MM" (24 h) → minutes after midnight; null when malformed. */
export function parseSearchTime(value: string | null | undefined): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((value ?? "").trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** The stored time when it is valid, otherwise the default (20:00). */
export function searchTimeOrDefault(value: string | null | undefined): string {
  return value && parseSearchTime(value) !== null ? value.trim() : DEFAULT_SEARCH_TIME;
}

/** Today's scheduled moment in local time. */
function scheduledToday(now: Date, minutes: number): Date {
  const at = new Date(now);
  at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return at;
}

/** True when today's scheduled time has passed and no run happened since then (local time). */
export function isRunDue(now: Date, searchTime: string, lastRunAt: string | null): boolean {
  const minutes = parseSearchTime(searchTime);
  if (minutes === null) return false;
  const due = scheduledToday(now, minutes);
  if (now < due) return false;
  if (!lastRunAt) return true;
  const last = new Date(lastRunAt);
  return Number.isNaN(last.getTime()) || last < due;
}

/** The next scheduled run after `now` (today if still ahead, otherwise tomorrow). */
export function nextRunAt(now: Date, searchTime: string): Date | null {
  const minutes = parseSearchTime(searchTime);
  if (minutes === null) return null;
  const today = scheduledToday(now, minutes);
  if (today > now) return today;
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow;
}

export type ScoredJob = { id: string; title: string; employer: string | null; score: number | null };

export type ScoreChange = ScoredJob & { previous: number | null };

export type RunDiff = {
  /** Jobs in the result that the previous run did not have (all jobs on the first run). */
  added: ScoredJob[];
  /** Jobs whose score went up since the previous run, biggest gain first. */
  movedUp: ScoreChange[];
  /** Jobs whose score went down. */
  movedDown: ScoreChange[];
  /** How many jobs of the previous run are no longer in the result (preferences changed, offer gone). */
  removed: number;
  firstRun: boolean;
};

/** Compares the current result with the scores stored by the previous run (job id → score). */
export function diffRuns(current: readonly ScoredJob[], previous: Readonly<Record<string, number | null>> | null): RunDiff {
  if (!previous) return { added: [...current], movedUp: [], movedDown: [], removed: 0, firstRun: true };
  const added: ScoredJob[] = [];
  const movedUp: ScoreChange[] = [];
  const movedDown: ScoreChange[] = [];
  for (const job of current) {
    if (!(job.id in previous)) {
      added.push(job);
      continue;
    }
    const before = previous[job.id] ?? null;
    if (job.score === null || before === null || job.score === before) continue;
    (job.score > before ? movedUp : movedDown).push({ ...job, previous: before });
  }
  movedUp.sort((a, b) => (b.score ?? 0) - (b.previous ?? 0) - ((a.score ?? 0) - (a.previous ?? 0)));
  const currentIds = new Set(current.map((job) => job.id));
  const removed = Object.keys(previous).filter((id) => !currentIds.has(id)).length;
  return { added, movedUp, movedDown, removed, firstRun: false };
}

export type ReportInput = {
  name: string;
  email: string;
  runAt: Date;
  trigger: "schedule" | "manual";
  total: number;
  top: readonly ScoredJob[];
  diff: RunDiff;
  topGap: { name: string; demand: number; avgScoreGain: number } | null;
  awaitingReplies: number;
  snapshotDate: string;
  appUrl: string;
  /** Auto mode's part of this run (null when Auto mode is off). */
  autoSend?: AutoSendSummary | null;
};

/** What Auto mode did during a run, as shown in the report. */
export type AutoSendSummary = {
  threshold: number;
  sent: { title: string; score: number | null }[];
  failed: { title: string; reason: string }[];
  /** Why nothing could be sent at all (no verified skill, no e-mail …), if so. */
  blocked?: string;
};

export type Report = { to: string; subject: string; body: string };

const line = (job: ScoredJob) => `- ${job.title} · ${job.employer ?? "employer not listed"} · ${job.score ?? "—"}/100`;

/** The Auto mode section of the report: what was sent to JobBoard (the SIMULATED portal) and what was not. */
export function autoSendLines(auto: AutoSendSummary): string[] {
  const lines = [`Auto mode (match ${auto.threshold} or higher, max 5 per run):`];
  if (auto.blocked) return [...lines, `- nothing was sent: ${auto.blocked}`];
  lines.push(...auto.sent.map((job) => `- sent to JobBoard (SIMULATED portal): ${job.title} · ${job.score ?? "—"}/100`));
  lines.push(...auto.failed.map((job) => `- not sent: ${job.title} — ${job.reason}`));
  if (auto.sent.length === 0 && auto.failed.length === 0) lines.push(`- no new job reached ${auto.threshold} — nothing was sent`);
  return lines;
}

/** The search report e-mail (plain text). Every number comes from the run; nothing is invented. */
export function buildReport(input: ReportInput): Report {
  const { diff } = input;
  const date = input.runAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const headline = diff.firstRun
    ? `${input.total} jobs match your profile`
    : diff.movedUp.length > 0 || diff.added.length > 0
      ? `${diff.added.length} new, ${diff.movedUp.length} moved up`
      : diff.removed > 0
        ? `${diff.removed} ${diff.removed === 1 ? "job" : "jobs"} left your search`
        : "No changes since the last search";
  const parts: string[] = [
    `Hi ${input.name.split(/\s+/)[0] || input.name},`,
    "",
    `${input.trigger === "schedule" ? "Your daily search ran" : "You ran a search"} on ${date}: ${input.total} jobs match your search preferences.`,
    "",
    "Best matches:",
    ...(input.top.length > 0
      ? input.top.map(line)
      : input.total === 0
        ? ["- no job matches your search preferences — widen them in Preferences"]
        : ["- none scored yet — add or verify experience to get scores"]),
  ];
  if (!diff.firstRun) {
    parts.push("", "Moved up since the last search:");
    parts.push(
      ...(diff.movedUp.length > 0
        ? diff.movedUp.slice(0, 5).map((job) => `${line(job)} (was ${job.previous ?? "—"})`)
        : ["- nothing moved up — verify a skill to see jobs climb"]),
    );
    if (diff.added.length > 0) parts.push("", "New in your search:", ...diff.added.slice(0, 5).map(line));
    if (diff.removed > 0) parts.push("", `${diff.removed} job(s) from the last search no longer match.`);
  }
  if (input.topGap) {
    parts.push(
      "",
      `Skill to build next: ${input.topGap.name} — ${input.topGap.demand} of ${input.total} jobs mention it, about +${Math.round(input.topGap.avgScoreGain)} average match (estimated).`,
    );
  }
  if (input.autoSend) parts.push("", ...autoSendLines(input.autoSend));
  if (input.awaitingReplies > 0) parts.push("", `${input.awaitingReplies} application(s) are still waiting for a reply.`);
  parts.push(
    "",
    `Open JobMaxxer: ${input.appUrl}/jobs`,
    "",
    `Offers: snapshot of ${input.snapshotDate}. Scores are computed by rules, not by AI.`,
  );
  return { to: input.email, subject: `JobMaxxer daily search · ${headline}`, body: parts.join("\n") };
}
