// Validators for the candidate profile, its preferences, skills and projects.
// Pure module (no database, no Next.js) — unit-tested in profile-input.test.ts.
// Every validator returns { ok: true, value } or { ok: false, errors } and never throws,
// so Server Actions can show field errors instead of crashing.
import type { SendMode } from "./application-input";
import type { SkillStatus, SourceKind } from "./matching";
import type { ProfileIdentity, ProfilePrefs, ProfileSkillInput, ProjectInput, WorkMode } from "./profile";

export const FAMILIES = [
  "backend",
  "fullstack",
  "frontend",
  "mobile",
  "devops_cloud",
  "data_ai_ml",
  "qa_testing",
  "security",
  "sysadmin_network",
  "it_support",
  "analyst_pm",
  "erp_sap",
  "embedded",
  "other",
] as const;
export type Family = (typeof FAMILIES)[number];

export const WORK_MODES: readonly WorkMode[] = ["remote", "hybrid", "onsite"];
export const SKILL_STATUSES: readonly SkillStatus[] = ["verified", "partial", "needs_review", "no_experience"];
export const SOURCE_KINDS: readonly SourceKind[] = ["cv", "git", "claude_code", "codex", "manual"];
export const SEND_MODES: readonly SendMode[] = ["review", "auto"];

export type Errors = Record<string, string>;
export type Result<T> = { ok: true; value: T } | { ok: false; errors: Errors };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^(https?:\/\/\S+|git@\S+|[\w.-]+\.[a-z]{2,}\/\S*)$/i;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const str = (value: unknown): string => (typeof value === "string" ? value : "");

const optionalText = (value: unknown): string | null => {
  const text = str(value).trim();
  return text ? text : null;
};

const fail = (errors: Errors): Result<never> => ({ ok: false, errors });

export function validateProfileIdentity(input: unknown): Result<ProfileIdentity> {
  if (!isObject(input)) return fail({ name: "Invalid profile data." });

  const name = str(input.name).trim();
  const email = str(input.email).trim();
  const city = str(input.city).trim();
  const headline = str(input.headline).trim();

  const errors: Errors = {};
  if (name.length < 1 || name.length > 80) errors.name = "Name must be 1-80 characters.";
  if (email && !EMAIL_RE.test(email)) errors.email = "Enter a valid e-mail address or leave it empty.";
  if (city.length > 80) errors.city = "City must be at most 80 characters.";
  if (headline.length > 80) errors.headline = "Headline must be at most 80 characters.";
  if (Object.keys(errors).length > 0) return fail(errors);

  return { ok: true, value: { name, email, city, headline } };
}

export function validatePrefs(input: unknown): Result<ProfilePrefs> {
  if (!isObject(input)) return fail({ prefs: "Invalid preferences." });

  const errors: Errors = {};

  const familiesRaw = Array.isArray(input.families) ? input.families : [];
  const families = [...new Set(familiesRaw.filter((value): value is string => typeof value === "string"))];
  const unknownFamilies = families.filter((family) => !FAMILIES.includes(family as Family));
  if (unknownFamilies.length > 0) errors.families = `Unknown role family: ${unknownFamilies.join(", ")}.`;

  const citiesRaw = Array.isArray(input.cities) ? input.cities : [];
  const cities = [
    ...new Set(
      citiesRaw
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ];
  if (cities.length > 20) errors.cities = "Choose at most 20 cities.";
  else if (cities.some((city) => city.length > 60)) errors.cities = "City names must be at most 60 characters.";

  const modesRaw = Array.isArray(input.workModes) ? input.workModes : [];
  const workModes = [...new Set(modesRaw.filter((value): value is WorkMode => WORK_MODES.includes(value as WorkMode)))];
  if (workModes.length === 0) errors.workModes = "Choose at least one work mode.";

  const minSalaryEur = input.minSalaryEur ?? null;
  if (
    minSalaryEur !== null &&
    !(Number.isInteger(minSalaryEur) && (minSalaryEur as number) >= 0 && (minSalaryEur as number) <= 20000)
  ) {
    errors.minSalaryEur = "Minimum salary must be a whole number between 0 and 20 000 EUR, or empty.";
  }

  if (typeof input.juniorOnly !== "boolean") errors.juniorOnly = "juniorOnly must be true or false.";

  const sendMode = input.sendMode;
  if (!SEND_MODES.includes(sendMode as SendMode)) errors.sendMode = 'Send mode must be "review" or "auto".';

  const autoThreshold = input.autoThreshold;
  if (!(Number.isInteger(autoThreshold) && (autoThreshold as number) >= 0 && (autoThreshold as number) <= 100)) {
    errors.autoThreshold = "Auto-send threshold must be a whole number 0-100.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);

  return {
    ok: true,
    value: {
      families,
      cities,
      workModes,
      minSalaryEur: minSalaryEur as number | null,
      juniorOnly: input.juniorOnly as boolean,
      sendMode: sendMode as SendMode,
      autoThreshold: autoThreshold as number,
    },
  };
}

export function validateSkillInput(input: unknown): Result<ProfileSkillInput> {
  if (!isObject(input)) return fail({ name: "Invalid skill data." });

  const errors: Errors = {};

  const name = str(input.name).trim();
  if (name.length < 1 || name.length > 80) errors.name = "Skill name must be 1-80 characters.";

  const status = input.status;
  if (!SKILL_STATUSES.includes(status as SkillStatus)) errors.status = "Unknown skill status.";

  const sourceKind = input.sourceKind;
  if (!SOURCE_KINDS.includes(sourceKind as SourceKind)) errors.sourceKind = "Unknown source kind.";

  const sourceRef = optionalText(input.sourceRef);
  if (sourceRef && sourceRef.length > 200) errors.sourceRef = "Source reference is too long (max 200 characters).";

  const evidence = optionalText(input.evidence);
  if (evidence && evidence.length > 4000) errors.evidence = "Evidence is too long (max 4 000 characters).";

  const contribution = optionalText(input.contribution);
  if (contribution && contribution.length > 1000) {
    errors.contribution = "Contribution is too long (max 1 000 characters).";
  }

  if (Object.keys(errors).length > 0) return fail(errors);

  return {
    ok: true,
    value: {
      name,
      status: status as SkillStatus,
      sourceKind: sourceKind as SourceKind,
      sourceRef,
      evidence,
      contribution,
    },
  };
}

export function validateProjectInput(input: unknown): Result<ProjectInput> {
  if (!isObject(input)) return fail({ name: "Invalid project data." });

  const errors: Errors = {};

  const name = str(input.name).trim();
  if (name.length < 1 || name.length > 120) errors.name = "Project name must be 1-120 characters.";

  const url = optionalText(input.url);
  if (url && !URL_RE.test(url)) errors.url = "Enter a repository URL such as github.com/user/repo.";

  const description = optionalText(input.description);
  if (description && description.length > 1000) {
    errors.description = "Description is too long (max 1 000 characters).";
  }

  const sourceKind = input.sourceKind;
  if (!SOURCE_KINDS.includes(sourceKind as SourceKind)) errors.sourceKind = "Unknown source kind.";

  const isPublic = input.isPublic ?? false;
  if (typeof isPublic !== "boolean") errors.isPublic = "isPublic must be true or false.";

  const verified = input.verified ?? false;
  if (typeof verified !== "boolean") errors.verified = "verified must be true or false.";

  const id = input.id;
  if (id !== undefined && !(Number.isInteger(id) && (id as number) > 0)) {
    errors.id = "Project id must be a positive integer.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);

  return {
    ok: true,
    value: {
      id: id as number | undefined,
      name,
      url,
      isPublic: isPublic as boolean,
      description,
      sourceKind: sourceKind as SourceKind,
      verified: verified as boolean,
    },
  };
}

/** Manual "Add experience" form: name + contribution required, status limited to verified/partial. */
export type ManualSkillInput = {
  name: string;
  contribution: string;
  status: Extract<SkillStatus, "verified" | "partial">;
  projectName: string | null;
};

export function validateManualSkill(input: unknown): Result<ManualSkillInput> {
  if (!isObject(input)) return fail({ name: "Invalid skill data." });

  const errors: Errors = {};

  const name = str(input.name).trim();
  if (name.length < 1 || name.length > 80) errors.name = "Skill name must be 1-80 characters.";

  const contribution = str(input.contribution).trim();
  if (contribution.length < 3 || contribution.length > 300) {
    errors.contribution = "Describe what you did in 3-300 characters.";
  }

  const status = input.status;
  if (status !== "verified" && status !== "partial") {
    errors.status = 'Choose "I did this myself" or "I ran / debugged it".';
  }

  const projectName = optionalText(input.projectName);
  if (projectName && projectName.length > 120) {
    errors.projectName = "Project name must be at most 120 characters.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);

  return {
    ok: true,
    value: {
      name,
      contribution,
      status: status as ManualSkillInput["status"],
      projectName,
    },
  };
}

/** The three outcome buttons in the verify panel. Contribution required for verified/partial. */
export type SkillDecisionInput = {
  key: string;
  status: SkillStatus;
  contribution: string | null;
};

export function validateSkillDecision(input: unknown): Result<SkillDecisionInput> {
  if (!isObject(input)) return fail({ status: "Invalid decision." });

  const errors: Errors = {};

  const key = str(input.key).trim();
  if (key.length < 1 || key.length > 160) errors.key = "Unknown skill.";

  const status = input.status;
  if (!SKILL_STATUSES.includes(status as SkillStatus)) errors.status = "Unknown skill status.";

  const contribution = optionalText(input.contribution);
  if (status === "verified" || status === "partial") {
    if (!contribution || contribution.length < 3 || contribution.length > 300) {
      errors.contribution = "Describe what you contributed in 3-300 characters.";
    }
  } else if (contribution && contribution.length > 300) {
    errors.contribution = "Contribution is too long (max 300 characters).";
  }

  if (Object.keys(errors).length > 0) return fail(errors);

  return {
    ok: true,
    value: {
      key,
      status: status as SkillStatus,
      contribution,
    },
  };
}
