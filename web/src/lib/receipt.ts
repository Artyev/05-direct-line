// web/src/lib/receipt.ts
// Hassle Receipt math: measured numbers from the app's own timestamps and counts, the estimated
// manual baseline (with its source) and the difference. Pure — unit-tested in receipt.test.ts.

export type ReceiptApplication = {
  /** When the resume was first generated for this offer (ISO); null when unknown. */
  resumeGeneratedAt: string | null;
  /** When the application was sent (ISO). */
  sentAt: string;
  /** Lines the claim check removed from the resume that was sent. */
  removedClaims: number;
};

export type ReceiptInput = {
  applications: ReceiptApplication[];
  /** Size of the current search — the offers JobMaxxer screened for this user. */
  offersScreened: number;
  /** Skills with status "verified" in the profile. */
  skillsVerified: number;
};

export type Receipt = {
  applications: number;
  /** Median minutes from "resume generated" to "sent"; null when no application has both timestamps. */
  medianMinutes: number | null;
  removedClaims: number;
  offersScreened: number;
  skillsVerified: number;
  manualMinutesMin: number;
  manualMinutesMax: number;
  savedMinutesMin: number;
  savedMinutesMax: number;
  empty: boolean;
};

/** Manual baseline per application — an estimate, see MANUAL_SOURCE. */
export const MANUAL_MINUTES_MIN = 10;
export const MANUAL_MINUTES_MAX = 30;

export const MANUAL_SOURCE =
  "team estimate from the FigJam research: 10–30 min per application to read the offer, adapt the CV and write a letter";

/** Middle value of a list (mean of the two middle values for an even count); null when empty. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const value =
    sorted.length % 2 === 1
      ? (sorted[middle] ?? 0)
      : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  return Math.round(value);
}

/** Minutes (one decimal) between two ISO timestamps; null when either is unparseable or the order is reversed. */
export function minutesBetween(from: string, to: string): number | null {
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / 6_000) / 10;
}

/** "< 1 min" for sub-minute durations (a fast review is a real result, not zero), otherwise whole minutes. */
export function formatMinutes(minutes: number | null): string {
  if (minutes === null) return "—";
  return minutes < 1 ? "< 1 min" : `${Math.round(minutes)} min`;
}

export function buildReceipt(input: ReceiptInput): Receipt {
  const applications = input.applications.length;
  const durations = input.applications.flatMap((application) => {
    if (!application.resumeGeneratedAt) return [];
    const minutes = minutesBetween(application.resumeGeneratedAt, application.sentAt);
    return minutes === null ? [] : [minutes];
  });
  const medianMinutes = median(durations);
  const measuredMinutes = applications * (medianMinutes ?? 0);
  const manualMinutesMin = applications * MANUAL_MINUTES_MIN;
  const manualMinutesMax = applications * MANUAL_MINUTES_MAX;

  return {
    applications,
    medianMinutes,
    removedClaims: input.applications.reduce((sum, application) => sum + application.removedClaims, 0),
    offersScreened: input.offersScreened,
    skillsVerified: input.skillsVerified,
    manualMinutesMin,
    manualMinutesMax,
    savedMinutesMin: Math.max(0, manualMinutesMin - measuredMinutes),
    savedMinutesMax: Math.max(0, manualMinutesMax - measuredMinutes),
    empty: applications === 0,
  };
}

/** Context figures from the pitch deck (slide 3), each with its kind and source — shown above the receipt. */
export type ContextFigure = { label: string; value: string; caption: string; kind: "Estimated" | "External" | "Illustrative"; source: string };

/** Illustrative search size used on the slide: 60–200 applications. */
export const ILLUSTRATIVE_APPLICATIONS: [number, number] = [60, 200];

export const SEARCH_CONTEXT: ContextFigure[] = [
  {
    label: "Write a CV",
    value: `${MANUAL_MINUTES_MIN}–${MANUAL_MINUTES_MAX} min`,
    caption: "per application",
    kind: "Estimated",
    source: "Team estimate",
  },
  {
    label: "Screen dozens of listings",
    value: "102 days",
    caption: "median to a first offer",
    kind: "External",
    source: "Huntr Q3 2026 report · 667 users who recorded a first offer",
  },
  {
    label: "Apply to each suitable role",
    value: `${Math.round((ILLUSTRATIVE_APPLICATIONS[0] * MANUAL_MINUTES_MIN) / 60)}–${Math.round(
      (ILLUSTRATIVE_APPLICATIONS[1] * MANUAL_MINUTES_MAX) / 60,
    )} hours`,
    caption: "over a search",
    kind: "Illustrative",
    source: `${ILLUSTRATIVE_APPLICATIONS[0]}–${ILLUSTRATIVE_APPLICATIONS[1]} applications × ${MANUAL_MINUTES_MIN}–${MANUAL_MINUTES_MAX} min`,
  },
];
