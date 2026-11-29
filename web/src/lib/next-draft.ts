// "What to try next" — suggestions for the next CV draft from the student's OWN application history.
// Pure module (no database, no LLM) — unit-tested in next-draft.test.ts.
//
// Three explicit rules, each comparing two groups of the student's sent applications by the share that reached
// an interview (or an offer) so far:
//   1. highlighted project — the most used highlighted project vs. every other application with a snapshot;
//   2. cover-letter language — Slovak vs. English;
//   3. match score — score ≥ 70 vs. below 70.
// A rule only gives advice when BOTH groups have n ≥ 2; otherwise it says "Not enough history yet (n = …)".
// Equal rates give "no difference yet". The wording is always "in your own history": this is a correlation in a
// handful of applications, never a claim that the feature caused the outcome.
export type HistoryItem = {
  applicationId: number;
  matchScore: number | null;
  /** True when any reply moved the application to interview or offer. */
  reachedInterview: boolean;
  /** Null when the application was sent before snapshots existed. */
  snapshot: { highlightedProject: string | null; letterLanguage: "sk" | "en" | null } | null;
};

export type GroupStat = { label: string; n: number; interviews: number };

export type Suggestion = {
  id: "project" | "language" | "score";
  topic: string;
  status: "advice" | "no-difference" | "not-enough";
  /** The advice, or the reason there is none. */
  text: string;
  /** Counts behind the text, e.g. "With Partner API: 2 of 3 got an interview · without: 0 of 3". */
  evidence: string;
  groups: GroupStat[];
};

export const MIN_GROUP = 2;
const SCORE_SPLIT = 70;

export const HISTORY_CAVEAT =
  "Correlation in your own history, not proof of cause — a few applications can mislead. Outcomes in this prototype are SIMULATED employer replies.";

function stat(label: string, items: readonly HistoryItem[]): GroupStat {
  return { label, n: items.length, interviews: items.filter((item) => item.reachedInterview).length };
}

const rate = (group: GroupStat): number => (group.n === 0 ? 0 : group.interviews / group.n);

const describe = (group: GroupStat): string => `${group.label}: ${group.interviews} of ${group.n} got an interview`;

function compare(
  id: Suggestion["id"],
  topic: string,
  a: GroupStat,
  b: GroupStat,
  advice: { a: string; b: string },
): Suggestion {
  const evidence = `${describe(a)} · ${describe(b)}`;
  const groups = [a, b];
  if (a.n < MIN_GROUP || b.n < MIN_GROUP) {
    const smallest = Math.min(a.n, b.n);
    return {
      id,
      topic,
      status: "not-enough",
      text: `Not enough history yet (n = ${smallest} in the smaller group; at least ${MIN_GROUP} needed in each).`,
      evidence,
      groups,
    };
  }
  if (rate(a) === rate(b)) {
    return { id, topic, status: "no-difference", text: "No difference yet in your own history.", evidence, groups };
  }
  return { id, topic, status: "advice", text: rate(a) > rate(b) ? advice.a : advice.b, evidence, groups };
}

function projectRule(items: readonly HistoryItem[]): Suggestion {
  const withSnapshot = items.filter((item) => item.snapshot !== null);
  const counts = new Map<string, number>();
  for (const item of withSnapshot) {
    const name = item.snapshot?.highlightedProject;
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0]?.[0];
  if (!top) {
    return {
      id: "project",
      topic: "Highlighted project",
      status: "not-enough",
      text: `Not enough history yet (n = 0 applications with a highlighted project).`,
      evidence: `${withSnapshot.length} application(s) with a recorded snapshot`,
      groups: [],
    };
  }
  const led = withSnapshot.filter((item) => item.snapshot?.highlightedProject === top);
  const rest = withSnapshot.filter((item) => item.snapshot?.highlightedProject !== top);
  return compare("project", "Highlighted project", stat(`Led with ${top}`, led), stat("Led with something else or nothing", rest), {
    a: `Keep leading with ${top} for similar roles — it went better in your own history.`,
    b: `Try leading with a different project than ${top} — those applications went better in your own history.`,
  });
}

function languageRule(items: readonly HistoryItem[]): Suggestion {
  const sk = items.filter((item) => item.snapshot?.letterLanguage === "sk");
  const en = items.filter((item) => item.snapshot?.letterLanguage === "en");
  return compare("language", "Cover-letter language", stat("Slovak letter", sk), stat("English letter", en), {
    a: "Slovak letters went better in your own history — keep writing Slovak for Slovak offers.",
    b: "English letters went better in your own history — consider English where the offer allows it.",
  });
}

function scoreRule(items: readonly HistoryItem[]): Suggestion {
  const strong = items.filter((item) => (item.matchScore ?? 0) >= SCORE_SPLIT);
  const weak = items.filter((item) => (item.matchScore ?? 0) < SCORE_SPLIT);
  return compare("score", "Match score", stat(`Score ≥ ${SCORE_SPLIT}`, strong), stat(`Score < ${SCORE_SPLIT}`, weak), {
    a: `Focus on jobs scoring ${SCORE_SPLIT}+ — they went better in your own history; close a skill gap before applying lower.`,
    b: `Jobs below ${SCORE_SPLIT} did better so far — your score may undervalue some of your experience; check the gaps.`,
  });
}

/** Up to three suggestions; actual advice first, then "no difference", then "not enough history". */
export function nextDraftSuggestions(items: readonly HistoryItem[]): Suggestion[] {
  if (items.length === 0) return [];
  const order: Record<Suggestion["status"], number> = { advice: 0, "no-difference": 1, "not-enough": 2 };
  return [projectRule(items), languageRule(items), scoreRule(items)]
    .map((suggestion, index) => ({ suggestion, index }))
    .sort((x, y) => order[x.suggestion.status] - order[y.suggestion.status] || x.index - y.index)
    .map(({ suggestion }) => suggestion)
    .slice(0, 3);
}

type HistorySource = {
  id: number;
  status: string;
  matchScore: number | null;
  events: { status: string | null }[];
};

/** Joins applications (with their events) and snapshots into the rule input. */
export function toHistoryItems(
  applications: readonly HistorySource[],
  snapshots: readonly { applicationId: number; highlightedProject: string | null; letterLanguage: "sk" | "en" | null }[],
): HistoryItem[] {
  const byId = new Map(snapshots.map((snapshot) => [snapshot.applicationId, snapshot]));
  const positive = (status: string | null) => status === "interview" || status === "offer";
  return applications.map((application) => {
    const snapshot = byId.get(application.id);
    return {
      applicationId: application.id,
      matchScore: application.matchScore,
      reachedInterview: positive(application.status) || application.events.some((event) => positive(event.status)),
      snapshot: snapshot ? { highlightedProject: snapshot.highlightedProject, letterLanguage: snapshot.letterLanguage } : null,
    };
  });
}
