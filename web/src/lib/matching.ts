// Pure scoring engine: requirement matching, weighted score, human summary, full-match check.
// No database, no Next.js imports — unit-tested in matching.test.ts.
//
// Scoring rules (also shown to judges in the UI):
//  - a must-have requirement weighs 3, a nice-to-have weighs 1;
//  - credit per status: verified 1, partial 0.5, needs_review 0.25, no_experience 0, missing 0;
//  - score = round(100 × Σ weight·credit / Σ weight);
//  - duplicate requirements (same skill key) count once, the stronger level wins;
//  - a language requirement counts like a skill requirement (key = language name, level ignored);
//  - an offer without requirements gets score null — "Not enough data to score", never an invented number.
import { coveredKeys, skillKey } from "./skills";

export type SkillStatus = "verified" | "partial" | "needs_review" | "no_experience";
export type SourceKind = "cv" | "git" | "claude_code" | "codex" | "manual";
export type RequirementLevel = "must" | "nice";

export type Requirement = { name: string; requirement: RequirementLevel; evidence: string };
export type LanguageReq = { language: string; level: string | null; requirement: RequirementLevel };

export type ProfileSkill = {
  name: string;
  key: string;
  status: SkillStatus;
  source_kind: SourceKind;
  source_ref: string | null;
  evidence: string | null;
  contribution: string | null;
};

export type ProfileLike = { skills: ProfileSkill[] };

export type ReqStatus = SkillStatus | "missing";
export type ReqMatch = { requirement: Requirement; status: ReqStatus; via?: string };
export type MatchResult = { score: number | null; matched: ReqMatch[]; summary: string[] };

export const MUST_WEIGHT = 3;
export const NICE_WEIGHT = 1;

const STATUS_RANK: Record<ReqStatus, number> = {
  verified: 4,
  partial: 3,
  needs_review: 2,
  no_experience: 1,
  missing: 0,
};

const CREDIT: Record<ReqStatus, number> = {
  verified: 1,
  partial: 0.5,
  needs_review: 0.25,
  no_experience: 0,
  missing: 0,
};

/** Canonical key → the profile skill that covers it best (highest status wins). */
export type ProfileIndex = Map<string, ProfileSkill>;

export function buildProfileIndex(skills: ProfileSkill[]): ProfileIndex {
  const index: ProfileIndex = new Map();
  for (const skill of skills) {
    for (const key of coveredKeys(skill.key)) {
      const current = index.get(key);
      if (!current || STATUS_RANK[current.status] < STATUS_RANK[skill.status]) index.set(key, skill);
    }
  }
  return index;
}

export function matchRequirement(requirement: Requirement, index: ProfileIndex): ReqMatch {
  const key = skillKey(requirement.name);
  const hit = key ? index.get(key) : undefined;
  if (!hit) return { requirement, status: "missing" };
  return hit.key === key
    ? { requirement, status: hit.status }
    : { requirement, status: hit.status, via: hit.name };
}

/** Merge skills and languages into one requirement list, one entry per skill key. */
function uniqueRequirements(requirements: Requirement[], languages: LanguageReq[]): Requirement[] {
  const byKey = new Map<string, Requirement>();
  const add = (requirement: Requirement) => {
    const key = skillKey(requirement.name);
    if (!key) return;
    const previous = byKey.get(key);
    if (!previous || (previous.requirement === "nice" && requirement.requirement === "must")) {
      byKey.set(key, requirement);
    }
  };
  for (const requirement of requirements) add(requirement);
  for (const language of languages) {
    add({ name: language.language, requirement: language.requirement, evidence: "" });
  }
  return [...byKey.values()];
}

export function scoreOffer(
  requirements: Requirement[],
  languages: LanguageReq[],
  profile: ProfileLike,
): MatchResult {
  const unique = uniqueRequirements(requirements, languages);
  if (unique.length === 0) {
    return { score: null, matched: [], summary: ["Not enough data to score"] };
  }
  const index = buildProfileIndex(profile.skills);
  const matched = unique.map((requirement) => matchRequirement(requirement, index));

  let weightSum = 0;
  let creditSum = 0;
  for (const match of matched) {
    const weight = match.requirement.requirement === "must" ? MUST_WEIGHT : NICE_WEIGHT;
    weightSum += weight;
    creditSum += weight * CREDIT[match.status];
  }
  const score = Math.round((100 * creditSum) / weightSum);
  return { score, matched, summary: summarize(matched) };
}

/** True when every must-have requirement is verified or partial (an unscorable offer is never a full match). */
export function fullMatch(result: MatchResult): boolean {
  if (result.score === null) return false;
  return result.matched.every(
    (match) =>
      match.requirement.requirement !== "must" ||
      match.status === "verified" ||
      match.status === "partial",
  );
}

function joinAnd(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Up to three short, deterministic lines built only from the matched data. */
function summarize(matched: ReqMatch[]): string[] {
  const musts = matched.filter((match) => match.requirement.requirement === "must");
  const namesOf = (status: ReqStatus) =>
    musts.filter((match) => match.status === status).map((match) => match.requirement.name);

  const lines: string[] = [];

  const verified = namesOf("verified");
  if (verified.length > 0) {
    lines.push(`${joinAnd(verified.slice(0, 2))} ${verified.length === 1 ? "is" : "are"} verified`);
  }
  const missing = namesOf("missing");
  if (missing.length > 0) {
    lines.push(`Missing ${joinAnd(missing.slice(0, 2))} lowers the score`);
  }
  const noExperience = namesOf("no_experience");
  if (noExperience.length > 0) {
    lines.push(`You marked ${joinAnd(noExperience.slice(0, 2))} as no experience`);
  }
  const needsReview = namesOf("needs_review");
  if (needsReview.length > 0) {
    lines.push(`${joinAnd(needsReview.slice(0, 2))} ${needsReview.length === 1 ? "needs" : "need"} verification`);
  }
  const partial = namesOf("partial");
  if (partial.length > 0) {
    lines.push(
      `${joinAnd(partial.slice(0, 2))} ${partial.length === 1 ? "is" : "are"} only partially verified`,
    );
  }
  if (lines.length === 0) {
    lines.push(musts.length > 0 ? "No must-have requirement is verified yet" : "Only nice-to-have requirements");
  }
  return lines.slice(0, 3);
}
