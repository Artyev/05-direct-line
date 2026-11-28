// Pure skill-gap analysis: which unverified skill would unlock the most offers.
// No database, no Next.js imports — unit-tested in gaps.test.ts.
//
// For every skill key that appears in the candidate's current search result and is not verified
// in the profile we report demand, how many offers would become full matches, and the average
// score gain. Requirement keys are computed once per offer, so 1018 offers stay well under 1 s.
import {
  buildProfileIndex,
  fullMatch,
  scoreOffer,
  type LanguageReq,
  type MatchResult,
  type ProfileLike,
  type ProfileSkill,
  type Requirement,
  type RequirementLevel,
  type ReqStatus,
} from "./matching";
import { skillKey } from "./skills";

export type GapOffer = { id: string; requirements: Requirement[]; languages?: LanguageReq[] };

export type SkillGap = {
  key: string;
  name: string;
  demand: number;
  mustDemand: number;
  newFullMatches: number;
  avgScoreGain: number;
  offerIds: string[];
  currentStatus: ReqStatus;
};

type KeyInfo = { level: RequirementLevel; name: string };

type PreparedOffer = {
  id: string;
  requirements: Requirement[];
  languages: LanguageReq[];
  result: MatchResult;
  isFull: boolean;
  keys: Map<string, KeyInfo>;
};

function collectKeys(requirements: Requirement[], languages: LanguageReq[]): Map<string, KeyInfo> {
  const keys = new Map<string, KeyInfo>();
  const add = (name: string, level: RequirementLevel) => {
    const key = skillKey(name);
    if (!key) return;
    const previous = keys.get(key);
    if (!previous || (previous.level === "nice" && level === "must")) keys.set(key, { level, name });
  };
  for (const requirement of requirements) add(requirement.name, requirement.requirement);
  for (const language of languages) add(language.language, language.requirement);
  return keys;
}

function mostCommon(counts: Map<string, number>): string | null {
  let best: string | null = null;
  let bestCount = -1;
  for (const [name, count] of counts) {
    if (count > bestCount) {
      best = name;
      bestCount = count;
    }
  }
  return best;
}

/** Returns a new profile where `key` is verified; the input profile is never mutated. */
export function simulateVerified(profile: ProfileLike, key: string): ProfileLike {
  const existing = profile.skills.find((skill) => skill.key === key);
  if (existing) {
    return {
      ...profile,
      skills: profile.skills.map((skill) =>
        skill.key === key ? { ...skill, status: "verified" as const } : skill,
      ),
    };
  }
  const added: ProfileSkill = {
    name: key,
    key,
    status: "verified",
    source_kind: "manual",
    source_ref: null,
    evidence: null,
    contribution: null,
  };
  return { ...profile, skills: [...profile.skills, added] };
}

export function analyzeGaps(offers: GapOffer[], profile: ProfileLike): SkillGap[] {
  const index = buildProfileIndex(profile.skills);

  const prepared: PreparedOffer[] = offers.map((offer) => {
    const languages = offer.languages ?? [];
    const result = scoreOffer(offer.requirements, languages, profile);
    return {
      id: offer.id,
      requirements: offer.requirements,
      languages,
      result,
      isFull: fullMatch(result),
      keys: collectKeys(offer.requirements, languages),
    };
  });

  type Candidate = { nameCounts: Map<string, number>; demand: number; mustDemand: number; offerIds: string[] };
  const candidates = new Map<string, Candidate>();

  for (const offer of prepared) {
    for (const [key, info] of offer.keys) {
      if (index.get(key)?.status === "verified") continue;
      let candidate = candidates.get(key);
      if (!candidate) {
        candidate = { nameCounts: new Map(), demand: 0, mustDemand: 0, offerIds: [] };
        candidates.set(key, candidate);
      }
      candidate.demand += 1;
      if (info.level === "must") candidate.mustDemand += 1;
      candidate.offerIds.push(offer.id);
      candidate.nameCounts.set(info.name, (candidate.nameCounts.get(info.name) ?? 0) + 1);
    }
  }

  const simulatedProfiles = new Map<string, ProfileLike>();
  const gaps: SkillGap[] = [];

  for (const [key, candidate] of candidates) {
    let simulated = simulatedProfiles.get(key);
    if (!simulated) {
      simulated = simulateVerified(profile, key);
      simulatedProfiles.set(key, simulated);
    }

    let gainSum = 0;
    let scored = 0;
    let newFullMatches = 0;
    for (const offer of prepared) {
      if (!offer.keys.has(key)) continue;
      const after = scoreOffer(offer.requirements, offer.languages, simulated);
      if (offer.result.score === null || after.score === null) continue;
      gainSum += after.score - offer.result.score;
      scored += 1;
      if (!offer.isFull && fullMatch(after)) newFullMatches += 1;
    }

    gaps.push({
      key,
      name: mostCommon(candidate.nameCounts) ?? key,
      demand: candidate.demand,
      mustDemand: candidate.mustDemand,
      newFullMatches,
      avgScoreGain: scored > 0 ? Math.round((gainSum / scored) * 10) / 10 : 0,
      offerIds: candidate.offerIds,
      currentStatus: index.get(key)?.status ?? "missing",
    });
  }

  // Skills that only a couple of offers mention (fewer than 2, or under 10 % of the result) go last: a big gain
  // in one offer is not a learning recommendation. Within each group: total gain over the result
  // (avg gain × offers mentioning it), then new full matches, then demand.
  const minDemand = Math.max(2, Math.ceil(offers.length * 0.1));
  const common = (gap: SkillGap) => (gap.demand >= minDemand ? 1 : 0);
  const totalGain = (gap: SkillGap) => gap.avgScoreGain * gap.demand;
  gaps.sort(
    (a, b) =>
      common(b) - common(a) ||
      totalGain(b) - totalGain(a) ||
      b.newFullMatches - a.newFullMatches ||
      b.demand - a.demand ||
      a.key.localeCompare(b.key),
  );
  return gaps;
}

/** The single skill worth learning next, or null when nothing is missing. */
export function topGap(gaps: SkillGap[]): SkillGap | null {
  return gaps[0] ?? null;
}
