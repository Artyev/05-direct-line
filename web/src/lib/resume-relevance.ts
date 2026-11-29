// Tailors the resume to one job: which projects lead, and which are left out because they do not relate to it.
// Pure module (no database, no Next.js) — unit-tested in resume-relevance.test.ts.
//
// Matching is explicit, no fuzzy magic:
//  1. A project "mentions" a skill when the skill's name or canonical key occurs as a WHOLE WORD
//     (case-insensitive) in the project fact text (name + description). The vocabulary is the job's
//     requirement names, the candidate's skill names, and every key of the IMPLIES graph (skills.ts).
//  2. A skill fact is "linked" to a project when its source label names the project's repository
//     (e.g. "GitHub · alex-k/partner-api · pom.xml" for github.com/alex-k/partner-api).
//  3. Mentioned + linked keys are expanded through IMPLIES (coveredKeys): a PostgreSQL project covers SQL.
//  4. Score = number of distinct job requirement keys the project covers.
// Projects with score > 0 are kept, ordered by score (ties: verified first, then profile order), capped at
// MAX_PROJECTS. When no project scores, the first project (verified first) is kept so the resume never has
// an empty project section.
import type { ReqMatch } from "./matching";
import type { Fact } from "./resume-facts";
import { coveredKeys, IMPLIES, skillKey } from "./skills";

export const MAX_PROJECTS = 3;

export const LEFT_OUT_REASON = "no overlap with this job's requirements";

export type LeftOutProject = { name: string; reason: string };

export type ProjectRanking = { kept: Fact[]; leftOut: LeftOutProject[] };

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** True when `term` occurs in `text` as a whole word (letters/digits around it do not count). */
export function mentionsWord(text: string, term: string): boolean {
  if (!term) return false;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`, "iu");
  return pattern.test(text);
}

/** Every spelling we look for, mapped to its canonical key. */
function vocabulary(skillFacts: Fact[], requirements: ReqMatch[]): Map<string, string> {
  const terms = new Map<string, string>();
  const add = (term: string) => {
    const key = skillKey(term);
    if (!key) return;
    terms.set(term.trim().toLowerCase(), key);
    terms.set(key, key);
  };
  for (const match of requirements) add(match.requirement.name);
  for (const fact of skillFacts) if (fact.name) add(fact.name);
  for (const [key, implied] of Object.entries(IMPLIES)) {
    add(key);
    for (const general of implied) add(general);
  }
  return terms;
}

/** "https://github.com/alex-k/partner-api.git" → "alex-k/partner-api"; null when there is no usable path. */
function repoSlug(url: string | null | undefined): string | null {
  if (!url) return null;
  const path = url
    .trim()
    .toLowerCase()
    .replace(/^(?:https?:\/\/)?(?:www\.)?[^/]+\//, "")
    .replace(/\.git$/, "")
    .replace(/\/+$/, "");
  return path.includes("/") ? path : null;
}

/** Canonical keys a project covers: mentioned in its text or linked through a skill's source, expanded via IMPLIES. */
function projectKeys(project: Fact, skillFacts: Fact[], terms: Map<string, string>): Set<string> {
  const direct = new Set<string>();
  for (const [term, key] of terms) {
    if (mentionsWord(project.text, term)) direct.add(key);
  }
  const slug = repoSlug(project.url) ?? repoSlug(project.source.replace(/^Repository · /, ""));
  if (slug) {
    for (const fact of skillFacts) {
      if (fact.skillKey && fact.source.toLowerCase().includes(slug)) direct.add(fact.skillKey);
    }
  }
  const covered = new Set<string>();
  for (const key of direct) for (const implied of coveredKeys(key)) covered.add(implied);
  return covered;
}

/**
 * Ranks project facts for one job. `projectFacts` must be in profile order; the result keeps that order for ties.
 * Pure: the same input always gives the same output.
 */
export function rankProjectsForJob(
  projectFacts: Fact[],
  skillFacts: Fact[],
  requirements: ReqMatch[],
): ProjectRanking {
  const requirementKeys = new Set(
    requirements.map((match) => skillKey(match.requirement.name)).filter((key) => key !== ""),
  );
  const terms = vocabulary(skillFacts, requirements);

  const scored = projectFacts.map((fact, index) => {
    const keys = projectKeys(fact, skillFacts, terms);
    let score = 0;
    for (const key of requirementKeys) if (keys.has(key)) score += 1;
    return { fact, index, score, verified: fact.strength === "verified" ? 1 : 0 };
  });

  const ordered = [...scored].sort(
    (a, b) => b.score - a.score || b.verified - a.verified || a.index - b.index,
  );
  const relevant = ordered.filter((item) => item.score > 0).slice(0, MAX_PROJECTS);
  const keptItems = relevant.length > 0 ? relevant : ordered.slice(0, 1);
  const keptIds = new Set(keptItems.map((item) => item.fact.id));

  return {
    kept: keptItems.map((item) => item.fact),
    leftOut: scored
      .filter((item) => !keptIds.has(item.fact.id))
      .map((item) => ({
        name: item.fact.name ?? item.fact.text,
        reason: item.score > 0 ? `less relevant than the ${MAX_PROJECTS} projects shown` : LEFT_OUT_REASON,
      })),
  };
}
