// Presentation helpers for job offers: labels, location and salary text, reality-check flag filtering,
// language rows and a description of the active filters. Pure module — unit-tested in job-display.test.ts.
import { FAMILY_LABELS } from "./families";
import { isWorkMode, type JobQuery } from "./job-filters";
import type { JobFlag } from "./jobs";
import type { LanguageReq, ReqMatch, ReqStatus } from "./matching";
import type { WorkMode } from "./profile";
import type { Family } from "./profile-input";
import { skillKey } from "./skills";

/** Snapshot date of the offers table (profesia.sk, 28 Nov 2026 — see README). */
export const OFFERS_SNAPSHOT = "28 Nov 2026";

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};

/** Flags hidden from the Reality check card: salary comparisons are too noisy to act on (decided). */
export const HIDDEN_FLAGS: readonly string[] = ["salary_vs_market"];

export function familyLabel(family: string | null): string {
  if (family === null || !Object.prototype.hasOwnProperty.call(FAMILY_LABELS, family)) return "—";
  return FAMILY_LABELS[family as Family];
}

export function workModeLabel(workMode: string | null): string | null {
  return isWorkMode(workMode) ? WORK_MODE_LABELS[workMode] : null;
}

export function formatLocation(job: { city: string | null; work_mode: string | null }): string {
  const city = job.city?.trim() || null;
  const mode = workModeLabel(job.work_mode);
  if (city && mode) return `${city} · ${mode}`;
  return city ?? mode ?? "Location not listed";
}

export function formatSalary(salaryText: string | null, fallback = "Not listed"): string {
  const text = salaryText?.trim();
  return text ? text : fallback;
}

/** Flags whose evidence is the offer's own text (shown as a quote); the others carry computed data. */
const QUOTED_FLAGS: readonly string[] = ["junior_requires_experience", "via_agency"];

/** True when the flag's evidence is a verbatim quote from the offer, not a value the pipeline derived. */
export function isQuotedEvidence(flag: JobFlag): boolean {
  return QUOTED_FLAGS.includes(flag.flag) && Boolean(flag.evidence) && !/^\w+=/.test(flag.evidence ?? "");
}

/**
 * Flags shown on a job. Hidden: noisy salary comparisons, and "junior but asks for years" when the pipeline could
 * not keep the offer's own words for it — that warning is only shown together with its quote.
 */
export function visibleFlags(flags: JobFlag[]): JobFlag[] {
  return flags.filter(
    (flag) =>
      !HIDDEN_FLAGS.includes(flag.flag) && (flag.flag !== "junior_requires_experience" || isQuotedEvidence(flag)),
  );
}

export type LanguageRow = { name: string; level: string | null; status: ReqStatus; via: string | null };

/** Joins the scored language requirements with the level stated in the offer ("English · B2"). */
export function languageRows(matches: ReqMatch[], languages: LanguageReq[]): LanguageRow[] {
  const levels = new Map<string, string | null>();
  for (const language of languages) levels.set(skillKey(language.language), language.level);
  return matches.map((match) => ({
    name: match.requirement.name,
    level: levels.get(skillKey(match.requirement.name)) ?? null,
    status: match.status,
    via: match.via ?? null,
  }));
}

/** Human-readable list of the filters currently narrowing the result (used by the empty state). */
export function describeFilters(query: JobQuery): string[] {
  const parts: string[] = [];
  if (query.q) parts.push(`search "${query.q}"`);
  if (query.family) parts.push(`role ${familyLabel(query.family)}`);
  if (query.city) parts.push(`city ${query.city}`);
  const mode = workModeLabel(query.workMode);
  if (mode) parts.push(`work model ${mode}`);
  if (query.minScore !== null) parts.push(`match score ${query.minScore}+`);
  return parts;
}
