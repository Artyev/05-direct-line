// URL state for the skill-gaps page: role family, selected skill and sort order.
// Pure module (no database, no Next.js) — unit-tested in gap-filters.test.ts.
// Unknown or malformed values fall back to the defaults, so a hand-edited URL never breaks the page.
import { FAMILY_LABELS } from "./families";
import type { SkillGap } from "./gaps";
import type { Family } from "./profile-input";
import { skillKey } from "./skills";

export const GAP_SORTS = ["impact", "demand", "gain"] as const;
export type GapSort = (typeof GAP_SORTS)[number];

export type GapQuery = {
  /** Role family filter — same semantics as the Jobs chips. */
  family: Family | null;
  /** Canonical skill key of the gap shown in the hero card. */
  skill: string | null;
  sort: GapSort;
};

export type GapSearchParams = Record<string, string | string[] | undefined>;

/** Type guard for the role families used in search preferences. */
export function isFamily(value: string): value is Family {
  return value in FAMILY_LABELS;
}

const isGapSort = (value: string | null): value is GapSort =>
  value !== null && (GAP_SORTS as readonly string[]).includes(value);

function firstValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function parseGapQuery(params: GapSearchParams): GapQuery {
  const family = firstValue(params.family);
  const skill = firstValue(params.skill);
  const sort = firstValue(params.sort);
  return {
    family: family !== null && isFamily(family) ? family : null,
    skill: skill === null ? null : skillKey(skill) || null,
    sort: isGapSort(sort) ? sort : "impact",
  };
}

/** Builds a `/skills` URL from the current query plus a patch; default values are omitted. */
export function buildGapHref(query: GapQuery, patch: Partial<GapQuery> = {}): string {
  const family = patch.family === undefined ? query.family : patch.family;
  const skill = patch.skill === undefined ? query.skill : patch.skill;
  const sort = patch.sort === undefined ? query.sort : patch.sort;

  const params = new URLSearchParams();
  if (family) params.set("family", family);
  if (skill) params.set("skill", skill);
  if (sort !== "impact") params.set("sort", sort);
  const search = params.toString();
  return search ? `/skills?${search}` : "/skills";
}

/** Applies the sort select; "impact" keeps the ranking computed by gaps.ts. */
export function sortGaps(gaps: SkillGap[], sort: GapSort): SkillGap[] {
  if (sort === "impact") return gaps;
  const sorted = [...gaps];
  if (sort === "demand") {
    sorted.sort(
      (a, b) => b.demand - a.demand || b.newFullMatches - a.newFullMatches || a.key.localeCompare(b.key),
    );
  } else {
    sorted.sort(
      (a, b) => b.avgScoreGain - a.avgScoreGain || b.demand - a.demand || a.key.localeCompare(b.key),
    );
  }
  return sorted;
}
