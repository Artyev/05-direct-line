// Builds the FACT LIST a resume may draw from: the only material the LLM is allowed to word.
// Pure module (no database, no Next.js) — unit-tested in resume-facts.test.ts.
//
// Rules (decided, not negotiable):
//  - only skills with status "verified" or "partial" become facts; needs_review and no_experience never do;
//  - a project's URL is included only when the repository is public (private repos never get a link);
//  - relevantSkillKeys = skills the job asks for that the profile covers (must before nice),
//    followed by the remaining verified/partial skills;
//  - project facts are ranked by relevance to the job (resume-relevance.ts): only the kept projects become facts,
//    in relevance order, and the others are returned as leftOutProjects (shown to the user, never to the LLM).
import type { ReqMatch } from "./matching";
import type { Profile, Project } from "./profile";
import { rankProjectsForJob, type LeftOutProject } from "./resume-relevance";
import { sourceLabel } from "./source-label";
import { skillKey } from "./skills";
import { collapseWhitespace } from "./value";

export type FactKind = "skill" | "project" | "contribution" | "identity";

export type Fact = {
  id: string;
  kind: FactKind;
  text: string;
  skillKey?: string;
  /** Display name: the skill name for skill facts, the project name for project facts. */
  name?: string;
  /** Project facts only: the repository URL, set ONLY for public repositories. */
  url?: string | null;
  strength: "verified" | "partial";
  /** Human label of where the fact comes from, e.g. "GitHub · alex-k/partner-api". */
  source: string;
};

export type JobForFacts = { requirements: ReqMatch[] };

export type FactsResult = { facts: Fact[]; relevantSkillKeys: string[]; leftOutProjects: LeftOutProject[] };

const COVERED: ReadonlySet<string> = new Set(["verified", "partial"]);

/** Skill fact text: the personal contribution when present, otherwise the skill name plus its evidence quote. */
function skillFactText(name: string, contribution: string | null, evidence: string | null): string {
  const own = collapseWhitespace(contribution);
  if (own) return own;
  const quote = collapseWhitespace(evidence);
  return quote ? `${name} — ${quote}` : name;
}

/** Order of the job's requirements: must-have first, then nice-to-have, keeping the offer's order inside each group. */
function orderedRequirementKeys(job: JobForFacts): string[] {
  const must: string[] = [];
  const nice: string[] = [];
  for (const match of job.requirements) {
    const key = skillKey(match.requirement.name);
    if (!key) continue;
    (match.requirement.requirement === "must" ? must : nice).push(key);
  }
  return [...must, ...nice];
}

export function buildFacts(profile: Profile, projects: Project[], job: JobForFacts): FactsResult {
  const facts: Fact[] = [];
  const coveredKeys = new Set<string>();

  const identity = collapseWhitespace(profile.headline) || collapseWhitespace(profile.name);
  if (identity) {
    facts.push({
      id: "i:headline",
      kind: "identity",
      text: identity,
      strength: "verified",
      source: "Your profile",
    });
  }

  for (const skill of profile.skills) {
    if (!COVERED.has(skill.status)) continue;
    const strength = skill.status === "verified" ? "verified" : "partial";
    const text = skillFactText(skill.name, skill.contribution, skill.evidence);
    facts.push({
      id: `s:${skill.key}`,
      kind: "skill",
      text,
      skillKey: skill.key,
      name: skill.name,
      strength,
      source: sourceLabel(skill),
    });
    coveredKeys.add(skill.key);
    if (collapseWhitespace(skill.contribution)) {
      facts.push({
        id: `c:${skill.key}`,
        kind: "contribution",
        text: collapseWhitespace(skill.contribution),
        skillKey: skill.key,
        strength,
        source: sourceLabel(skill),
      });
    }
  }

  const projectFacts = projects.map((project): Fact => {
    const description = collapseWhitespace(project.description);
    const url = project.isPublic ? collapseWhitespace(project.url) || null : null;
    const text = description ? `${project.name} — ${description}` : project.name;
    return {
      id: `p:${project.id}`,
      kind: "project",
      text,
      name: project.name,
      url,
      strength: project.verified ? "verified" : "partial",
      source: url ? `Repository · ${url}` : "Your projects",
    };
  });
  const ranking = rankProjectsForJob(
    projectFacts,
    facts.filter((fact) => fact.kind === "skill"),
    job.requirements,
  );
  facts.push(...ranking.kept);

  const relevant: string[] = [];
  const seen = new Set<string>();
  for (const key of orderedRequirementKeys(job)) {
    if (!coveredKeys.has(key) || seen.has(key)) continue;
    seen.add(key);
    relevant.push(key);
  }
  for (const skill of profile.skills) {
    if (!COVERED.has(skill.status) || seen.has(skill.key)) continue;
    seen.add(skill.key);
    relevant.push(skill.key);
  }

  return { facts, relevantSkillKeys: relevant, leftOutProjects: ranking.leftOut };
}

/** The skill facts in relevance order, ready for the resume's skills list (built by code, never by the LLM). */
export function relevantSkillFacts(facts: Fact[], relevantSkillKeys: string[]): Fact[] {
  const byKey = new Map<string, Fact>();
  for (const fact of facts) {
    if (fact.kind === "skill" && fact.skillKey) byKey.set(fact.skillKey, fact);
  }
  return relevantSkillKeys.flatMap((key) => {
    const fact = byKey.get(key);
    return fact ? [fact] : [];
  });
}
