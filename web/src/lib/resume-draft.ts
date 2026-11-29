// Turns facts into a resume draft. The LLM only words the facts; code picks them and checks every line.
// Pure except for the injected LLM function (default: chatJson) — unit-tested in resume-draft.test.ts.
//
// Flow: draftResume → (LLM or templateDraft) → checkDraft → ResumeDraft.
// checkDraft is also used when the user saves manual edits, so a typed unverified skill is removed too.
import type { LlmResult } from "./llm";
import { chatJson } from "./llm";
import type { ReqMatch } from "./matching";
import type { Profile } from "./profile";
import { relevantSkillFacts, type Fact } from "./resume-facts";
import { CODE_GUIDELINE_IDS, guidelinesPrompt, parseAppliedGuidelines } from "./resume-guidelines";
import type { LeftOutProject } from "./resume-relevance";
import { coveredKeys, skillKey } from "./skills";
import { collapseWhitespace, isObject } from "./value";

export type DraftBullet = { text: string; factIds: string[] };

export type DraftProject = { factId: string; name: string; url: string | null; bullets: DraftBullet[] };

export type DraftSkill = { name: string; factId: string; partial: boolean };

export type RemovedLine = { text: string; reason: string };

export type ResumeDraft = {
  headline: string;
  summary: string;
  projects: DraftProject[];
  skills: DraftSkill[];
  coverLetter: { language: "sk" | "en"; text: string };
  removed: RemovedLine[];
  generator: "ai" | "template";
  /** Projects not used for this job (resume-relevance.ts). Optional: drafts stored before tailoring lack it. */
  leftOutProjects?: LeftOutProject[];
  /**
   * Ids of the resume guidelines this draft follows (resume-guidelines.ts): the code-guaranteed ones plus the ones the
   * model reported. Optional: drafts stored before guidelines lack it.
   */
  guidelines?: string[];
};

export type JobForDraft = {
  id: string;
  title: string;
  employer: string | null;
  sections: Record<string, string>;
  requirements: ReqMatch[];
  /** Other skill names from the whole market (lib/jobs.ts marketSkillNames), so the claim check also catches them. */
  marketSkills?: string[];
};

export type LlmFn = (system: string, user: string, validate: (value: unknown) => unknown | null) => Promise<LlmResult<unknown>>;

const MAX_COVER_WORDS = 180;

const asString = (value: unknown): string => (typeof value === "string" ? collapseWhitespace(value) : "");

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").map(collapseWhitespace) : [];

// ---------------------------------------------------------------------------------------------
// Language detection
// ---------------------------------------------------------------------------------------------

const SLOVAK_CHARS = /[áäčďéíĺľňóôŕšťúýž]/i;

const SLOVAK_WORDS = new Set([
  "a", "v", "na", "sa", "je", "sme", "pre", "ktorý", "ktorá", "ktoré", "so", "do", "od", "pri",
  "skúsenosti", "skúsenosť", "práca", "prácu", "tím", "tímu", "ponuka", "ponuke", "požiadavky",
  "náplň", "pracovná", "pracovné", "miesto", "vývoj", "vývoja", "znalosť", "znalosti", "prax",
]);

/** Slovak when the offer's sections contain Slovak diacritics or several common Slovak words. */
export function offerLanguage(job: Pick<JobForDraft, "sections">): "sk" | "en" {
  const text = Object.values(job.sections).join(" ");
  if (!text.trim()) return "en";
  if (SLOVAK_CHARS.test(text)) return "sk";
  const words = text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const hits = words.filter((word) => SLOVAK_WORDS.has(word)).length;
  return hits >= 3 ? "sk" : "en";
}

// ---------------------------------------------------------------------------------------------
// Claim check
// ---------------------------------------------------------------------------------------------

/** Splits text into sentences so a single bad claim removes only its own sentence. */
function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map(collapseWhitespace)
    .filter(Boolean);
}

/** A skill name the claim check looks for; `exact` names must match their letter case (market names like "Go"). */
type KnownSkill = { name: string; exact: boolean };

/** Market names that are also ordinary English words or letters; matching them would remove normal sentences. */
const AMBIGUOUS_MARKET_NAMES = new Set(["go", "r", "c", "can", "lin", "ai", "networking", "agile", "scrum", "sap", "pam", "sip", "soc", "ids", "ips", "san", "nas", "ux"]);

/**
 * Every skill name we can recognise in free text: the job's requirements and their implied keys and the profile's
 * skills (any letter case), plus the market's skill names (exact letter case, ambiguous words skipped).
 */
function knownSkillNames(job: JobForDraft, profile: Profile): Map<string, KnownSkill> {
  const names = new Map<string, KnownSkill>();
  const add = (name: string, exact: boolean) => {
    const key = skillKey(name);
    if (key && !names.has(key)) names.set(key, { name, exact });
  };
  for (const match of job.requirements) {
    add(match.requirement.name, false);
    for (const implied of coveredKeys(skillKey(match.requirement.name))) add(implied, false);
  }
  for (const skill of profile.skills) add(skill.name, false);
  for (const name of job.marketSkills ?? []) {
    if (!AMBIGUOUS_MARKET_NAMES.has(name.toLowerCase())) add(name, true);
  }
  return names;
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const skillPattern = (name: string, flags: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?:e?s)?(?![\\p{L}\\p{N}])`, flags);

/** Market names that read as ordinary capitalised words ("Security", "Cloud computing"): ignored at a sentence start. */
const PLAIN_WORD_NAME = /^[A-Z][a-z]+(?: [a-z]+)*$/;

/** True when the sentence mentions the skill as a whole word, also in the plural ("REST APIs"). */
function mentions(sentence: string, skill: KnownSkill): boolean {
  const pattern = skillPattern(skill.name, skill.exact ? "gu" : "giu");
  const startsAt = sentence.length - sentence.trimStart().length;
  for (const match of sentence.matchAll(pattern)) {
    if (skill.exact && PLAIN_WORD_NAME.test(skill.name) && match.index === startsAt) continue;
    return true;
  }
  return false;
}

/** Blanks out the confirmed skill names, so "REST API" never reads as an unconfirmed "API". Keeps positions. */
function maskConfirmed(sentence: string, confirmedNames: string[]): string {
  return confirmedNames.reduce(
    (text, name) => text.replace(skillPattern(name, "giu"), (match) => " ".repeat(match.length)),
    sentence,
  );
}

/** "3 years", "2+ years", "5 rokov": a number of years the facts do not state is an invented claim. */
const YEARS_PATTERN = /(\d+)\s*\+?\s*(?:-\s*)?(?:years?|yrs?|rok(?:ov|y|u)?)\b/giu;

function unsupportedYears(sentence: string, facts: Fact[]): string | null {
  for (const match of sentence.matchAll(YEARS_PATTERN)) {
    const stated = new RegExp(`(?<!\\d)${match[1]}\\s*\\+?\\s*-?\\s*years?`, "i");
    if (!facts.some((fact) => stated.test(fact.text))) return match[0];
  }
  return null;
}

/** Keys the profile covers with a verified/partial fact. */
function coveredByFacts(facts: Fact[]): Set<string> {
  const covered = new Set<string>();
  for (const fact of facts) {
    if (fact.kind !== "skill" || !fact.skillKey) continue;
    for (const key of coveredKeys(fact.skillKey)) covered.add(key);
  }
  return covered;
}

type CheckContext = {
  facts: Fact[];
  factById: Map<string, Fact>;
  covered: Set<string>;
  known: Map<string, KnownSkill>;
  /** Names of confirmed skills, longest first: masked before looking for unconfirmed ones. */
  confirmedNames: string[];
  /** The job's title and employer: naming the job you apply for is not a claim ("applying for the DevOps Engineer…"). */
  jobNames: string[];
  /** Public repository URLs from the facts — the only links a resume may contain. */
  allowedUrls: Set<string>;
};

function makeContext(facts: Fact[], job: JobForDraft, profile: Profile): CheckContext {
  const factById = new Map(facts.map((fact) => [fact.id, fact]));
  const allowedUrls = new Set(
    facts.flatMap((fact) => (fact.kind === "project" && fact.url ? [normalizeUrl(fact.url)] : [])),
  );
  const covered = coveredByFacts(facts);
  const known = knownSkillNames(job, profile);
  const confirmedNames = [
    ...facts.flatMap((fact) => (fact.kind === "skill" ? [fact.name ?? fact.text] : [])),
    ...[...known].filter(([key]) => covered.has(key)).map(([, skill]) => skill.name),
  ]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const jobNames = [job.title, job.employer ?? ""].map(collapseWhitespace).filter(Boolean);
  return { facts, factById, covered, known, confirmedNames, jobNames, allowedUrls };
}

/** Fact ids such as "(s:java)" or "(s:postgresql, s:sql)" that the LLM sometimes copies into the prose. */
const FACT_ID_PATTERN = /\s*\(\s*[ispc]:[^()]*?\)/g;

/** Strips fact ids from text; exported for tests. */
export function stripFactIds(text: string): string {
  return text.replace(FACT_ID_PATTERN, "").replace(/\s+([.,;:!?])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

/** Sentences about the application itself ("applying for the … role", "uchádzam sa o pozíciu …"). */
const APPLICATION_CUES = /\b(?:apply|applying|application|role|position|vacancy|opening)\b|pozíci|uchádza|hlásim sa/iu;

/** Removes sentences that mention an unverified skill; returns the surviving text and the removed lines. */
function scrubText(text: string, context: CheckContext): { text: string; removed: RemovedLine[] } {
  const removed: RemovedLine[] = [];
  const kept: string[] = [];
  for (const sentence of splitSentences(text)) {
    const withoutJob = context.jobNames.reduce(
      (text, name) => text.replace(new RegExp(escapeRegExp(name), "giu"), (match) => " ".repeat(match.length)),
      collapseWhitespace(sentence),
    );
    const unmasked = maskConfirmed(withoutJob, context.confirmedNames);
    const aboutTheApplication = APPLICATION_CUES.test(sentence);
    const bad = [...context.known.entries()].find(
      ([key, skill]) =>
        !context.covered.has(key) &&
        // "API" is covered by a confirmed "REST API", "Spring" by "Spring Boot".
        !context.confirmedNames.some((name) => skillPattern(skill.name, "iu").test(name)) &&
        // A skill named in a confirmed fact's own text ("wrote bash scripts") is traced, not invented.
        !context.facts.some((fact) => fact.kind !== "project" && skillPattern(skill.name, "iu").test(fact.text)) &&
        // "I am applying for the DevOps Specialist role": words of the job title name the job, they claim nothing.
        !(aboutTheApplication && context.jobNames.length > 0 && skillPattern(skill.name, "iu").test(context.jobNames[0])) &&
        mentions(unmasked, skill),
    );
    if (bad) {
      removed.push({ text: sentence, reason: `${bad[1].name} is not verified in your profile` });
      continue;
    }
    const years = unsupportedYears(sentence, context.facts);
    if (years) {
      removed.push({ text: sentence, reason: `"${years}" is not stated in your facts` });
      continue;
    }
    kept.push(sentence);
  }
  return { text: kept.join(" "), removed };
}

const URL_PATTERN = /(?:https?:\/\/)?(?:www\.)?(?:github\.com|gitlab\.com|bitbucket\.org)\/[^\s),;]+|https?:\/\/[^\s),;]+/gi;

const normalizeUrl = (url: string): string =>
  url.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[./]+$/, "");

/**
 * Removes every link that is not a PUBLIC project URL from the facts. Private repositories never get a link
 * (decided rule), and the LLM must not invent links either.
 */
function stripPrivateUrls(text: string, context: CheckContext): string {
  return stripFactIds(text)
    .replace(URL_PATTERN, (url) => (context.allowedUrls.has(normalizeUrl(url)) ? url : ""))
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();
}

function scrubBullet(bullet: DraftBullet, context: CheckContext): { bullet: DraftBullet | null; removed: RemovedLine[] } {
  const known = bullet.factIds.filter((id) => context.factById.has(id));
  if (known.length === 0) {
    return { bullet: null, removed: [{ text: bullet.text, reason: "no source" }] };
  }
  const scrubbed = scrubText(stripPrivateUrls(bullet.text, context), context);
  if (!scrubbed.text) {
    return {
      bullet: null,
      removed: [...scrubbed.removed, { text: bullet.text, reason: "no source" }],
    };
  }
  return { bullet: { text: scrubbed.text, factIds: known }, removed: scrubbed.removed };
}

/** The skills list is built by code from the relevant facts — the LLM never decides it. */
function buildSkills(facts: Fact[], relevantSkillKeys: string[]): DraftSkill[] {
  return relevantSkillFacts(facts, relevantSkillKeys).map((fact) => ({
    name: fact.name ?? fact.text,
    factId: fact.id,
    partial: fact.strength === "partial",
  }));
}

/** Runs the claim check over a draft. Pure: same input, same output. */
export function checkDraft(
  draft: ResumeDraft,
  facts: Fact[],
  job: JobForDraft,
  profile: Profile,
  relevantSkillKeys: string[],
): ResumeDraft {
  const context = makeContext(facts, job, profile);
  const removed: RemovedLine[] = [];

  // The headline is checked like any sentence; if nothing survives, the profile's own headline (or name) is used.
  const headline = scrubText(stripPrivateUrls(draft.headline, context), context);
  removed.push(...headline.removed);
  const summary = scrubText(stripPrivateUrls(draft.summary, context), context);
  removed.push(...summary.removed);

  const projects: DraftProject[] = [];
  for (const project of draft.projects) {
    const bullets: DraftBullet[] = [];
    for (const bullet of project.bullets) {
      const result = scrubBullet(bullet, context);
      removed.push(...result.removed);
      if (result.bullet) bullets.push(result.bullet);
    }
    if (bullets.length === 0) continue;
    const fact = context.factById.get(project.factId);
    const url = fact?.url ?? null;
    projects.push({ factId: project.factId, name: project.name, url, bullets });
  }

  const letter = scrubText(stripPrivateUrls(draft.coverLetter.text, context), context);
  removed.push(...letter.removed);

  return {
    headline: headline.text || collapseWhitespace(profile.headline) || collapseWhitespace(profile.name),
    summary: summary.text,
    projects,
    skills: buildSkills(facts, relevantSkillKeys),
    coverLetter: { language: draft.coverLetter.language, text: letter.text },
    removed,
    generator: draft.generator,
    leftOutProjects: draft.leftOutProjects ?? [],
    guidelines: draft.guidelines,
  };
}

// ---------------------------------------------------------------------------------------------
// Template fallback (deterministic, no LLM)
// ---------------------------------------------------------------------------------------------

function joinAnd(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Deterministic draft built only from facts. Used when the LLM fails and by tests. */
export function templateDraft(facts: Fact[], job: JobForDraft, profile: Profile, relevantSkillKeys: string[]): ResumeDraft {
  const skillFacts = relevantSkillFacts(facts, relevantSkillKeys);
  const headline = collapseWhitespace(profile.headline) || collapseWhitespace(profile.name);
  const topSkills = skillFacts.slice(0, 3).map((fact) => fact.name ?? fact.text);
  const summary = topSkills.length > 0
    ? `${headline} with verified experience in ${joinAnd(topSkills)}.`
    : headline;

  const projects: DraftProject[] = [];
  for (const fact of facts) {
    if (fact.kind !== "project") continue;
    const name = fact.name ?? fact.text;
    const url = fact.url ?? null;
    const bullets: DraftBullet[] = [];
    const contribution = facts.find((item) => item.kind === "contribution" && item.text && fact.text.includes(item.text));
    if (contribution) bullets.push({ text: contribution.text, factIds: [contribution.id] });
    const description = fact.text.includes(" — ") ? fact.text.split(" — ").slice(1).join(" — ") : "";
    if (description) bullets.push({ text: description, factIds: [fact.id] });
    if (bullets.length === 0) bullets.push({ text: fact.text, factIds: [fact.id] });
    projects.push({ factId: fact.id, name, url, bullets });
  }

  const language = offerLanguage(job);
  const employer = job.employer ?? "your team";
  const coverLetter = language === "sk"
    ? `Vážený tím ${employer},\n\nhlásim sa na pozíciu ${job.title}. Moje overené skúsenosti zahŕňajú ${joinAnd(topSkills) || "základy programovania"}. Rád by som ich rozvíjal vo vašom tíme.\n\nS pozdravom,\n${profile.name}`
    : `Dear hiring team at ${employer},\n\nI am applying for the ${job.title} position. My verified experience includes ${joinAnd(topSkills) || "software development fundamentals"}. I would like to develop it further with your team.\n\nBest regards,\n${profile.name}`;

  return {
    headline,
    summary,
    projects,
    skills: buildSkills(facts, relevantSkillKeys),
    coverLetter: { language, text: coverLetter },
    removed: [],
    generator: "template",
    guidelines: [...CODE_GUIDELINE_IDS],
  };
}

// ---------------------------------------------------------------------------------------------
// LLM draft
// ---------------------------------------------------------------------------------------------

const SYSTEM_PROMPT = `You write a junior developer's resume and cover letter using ONLY the facts provided.
Rules:
- Cite the id of every fact you use in "factIds" ONLY — never write fact ids like "(s:java)" into the text.
  Never invent a fact, a skill, a year or a number.
- The resume (headline, summary, bullets) is always in English; only the cover letter uses the requested language.
- Follow these resume guidelines (Harvard career services, MIT CAPD, Europass), strongest relevant experience first:
${guidelinesPrompt()}
- Mention only skills that appear in the facts. Do not name any other technology, not even to say the candidate lacks
  it or wants to learn it.
- Never use words like "expert", "guru", "ninja". Never state years of experience unless a fact states them.
- A fact with strength "partial" must be worded as what the person actually did
  (e.g. "debugged PostgreSQL queries"), never as something they designed or led.
- Write for an employer: do not paste raw evidence (file names, annotations, dependency ids, commit counts
  like "142 commits") and do not mention AI tools or what an AI generated — just leave that part out.
- Answer with JSON only: {"guidelines": string[], "headline": string, "summary": string,
  "projects": [{"factId": string, "bullets": [{"text": string, "factIds": string[]}]}],
  "coverLetter": string}. "guidelines" is required: the ids in [brackets] above that this draft applies.`;

function buildUserPrompt(facts: Fact[], job: JobForDraft, profile: Profile, language: "sk" | "en"): string {
  const factLines = facts.map((fact) => `- ${fact.id} [${fact.kind}/${fact.strength}] ${fact.text}`).join("\n");
  const requirementLines = job.requirements
    .map((match) => `- ${match.requirement.name} (${match.requirement.requirement})`)
    .join("\n");
  const letterRule = language === "sk"
    ? "Write the cover letter in Slovak, addressed generically (\"Vážený tím …\"), at most 180 words."
    : "Write the cover letter in English, addressed generically (\"Dear hiring team\"), at most 180 words.";
  return `Candidate: ${profile.name}, ${profile.city}.
Target job: ${job.title} at ${job.employer ?? "an employer"}.
Requirements:
${requirementLines || "- none listed"}
Facts (the only allowed material):
${factLines || "- none"}
${letterRule}`;
}

type RawDraft = {
  headline: string;
  summary: string;
  projects: { factId: string; bullets: DraftBullet[] }[];
  coverLetter: string;
  guidelines: string[];
};

function validateRaw(value: unknown): RawDraft | null {
  if (!isObject(value)) return null;
  const headline = asString(value.headline);
  const summary = asString(value.summary);
  const coverLetter = asString(value.coverLetter);
  if (!headline || !summary || !coverLetter) return null;
  const projects = Array.isArray(value.projects)
    ? value.projects.flatMap((item) => {
        if (!isObject(item) || typeof item.factId !== "string") return [];
        const bullets = Array.isArray(item.bullets)
          ? item.bullets.flatMap((bullet) => {
              if (!isObject(bullet)) return [];
              const text = asString(bullet.text);
              if (!text) return [];
              return [{ text, factIds: asStringArray(bullet.factIds) }];
            })
          : [];
        return [{ factId: item.factId, bullets }];
      })
    : [];
  return { headline, summary, projects, coverLetter, guidelines: parseAppliedGuidelines(value.guidelines) };
}

/** Turns a validated LLM answer into a checked draft (project names and URLs come from the facts, not the LLM). */
function fromRaw(
  raw: RawDraft,
  language: "sk" | "en",
  facts: Fact[],
  job: JobForDraft,
  profile: Profile,
  relevantSkillKeys: string[],
): ResumeDraft {
  const projectFacts = facts.filter((fact) => fact.kind === "project");
  // Facts are already in relevance order (resume-relevance.ts), so the resume keeps that order whatever the LLM did.
  const projects: DraftProject[] = projectFacts.flatMap((fact) => {
    const project = raw.projects.find((item) => item.factId === fact.id);
    if (!project) return [];
    return [{ factId: fact.id, name: fact.name ?? fact.text, url: fact.url ?? null, bullets: project.bullets }];
  });
  const draft: ResumeDraft = {
    headline: raw.headline,
    summary: raw.summary,
    projects,
    skills: [],
    coverLetter: { language, text: raw.coverLetter },
    removed: [],
    generator: "ai",
    guidelines: [...CODE_GUIDELINE_IDS, ...raw.guidelines],
  };
  return checkDraft(draft, facts, job, profile, relevantSkillKeys);
}

/** One LLM call; on any failure the deterministic template draft is returned instead. */
export async function draftResume(
  facts: Fact[],
  job: JobForDraft,
  profile: Profile,
  relevantSkillKeys: string[],
  llm: LlmFn = chatJson,
): Promise<ResumeDraft> {
  const language = offerLanguage(job);
  const result = await llm(SYSTEM_PROMPT, buildUserPrompt(facts, job, profile, language), validateRaw);
  // Validated again here so an injected LLM function cannot bypass the shape check.
  const raw = result.ok ? validateRaw(result.value) : null;
  if (!raw) return templateDraft(facts, job, profile, relevantSkillKeys);
  return fromRaw(raw, language, facts, job, profile, relevantSkillKeys);
}

/** Rewrites a draft following a user instruction; the result still goes through checkDraft. Null when the LLM fails. */
export async function editDraftWithAi(
  draft: ResumeDraft,
  instruction: string,
  facts: Fact[],
  job: JobForDraft,
  profile: Profile,
  relevantSkillKeys: string[],
  llm: LlmFn = chatJson,
): Promise<ResumeDraft | null> {
  const language = draft.coverLetter.language;
  const user = `${buildUserPrompt(facts, job, profile, language)}

Current draft (rewrite it following the instruction, keep the same JSON shape):
${JSON.stringify({ headline: draft.headline, summary: draft.summary, projects: draft.projects, coverLetter: draft.coverLetter.text })}

Instruction: ${instruction}`;
  const result = await llm(SYSTEM_PROMPT, user, validateRaw);
  const raw = result.ok ? validateRaw(result.value) : null;
  if (!raw) return null;
  const edited = fromRaw(raw, language, facts, job, profile, relevantSkillKeys);
  return { ...edited, leftOutProjects: draft.leftOutProjects ?? [] };
}

/** Word count used by the UI to warn when the cover letter exceeds the limit. */
export function coverLetterWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export const COVER_LETTER_MAX_WORDS = MAX_COVER_WORDS;
