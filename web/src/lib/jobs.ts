// Offer search over the candidate profile: SQL filtering by prefs + UI filters, scoring via matching.ts.
// Used while rendering → async, calls connection() first (Cache Components).
// All SQL lives here; all scoring logic lives in matching.ts.
import { connection } from "next/server";
import { getDb } from "./db";
import type { GapOffer } from "./gaps";
import {
  fullMatch,
  scoreOffer,
  type LanguageReq,
  type MatchResult,
  type Requirement,
  type RequirementLevel,
  type ReqMatch,
} from "./matching";
import type { Profile, ProfilePrefs } from "./profile";
import { WORK_MODES } from "./profile-input";
import { skillKey } from "./skills";
import { isObject } from "./value";

export type JobFlag = {
  flag: string;
  severity: "warning" | "info";
  label: string;
  message: string;
  evidence: string | null;
};

export type JobMatch = {
  id: string;
  title: string;
  employer: string | null;
  city: string | null;
  location: string | null;
  salary_text: string | null;
  salary_min_eur: number | null;
  employment_type: string | null;
  date_posted: string | null;
  family: string | null;
  seniority: string | null;
  junior: boolean;
  work_mode: string | null;
  score: number | null;
  summary: string[];
  flags: JobFlag[];
  fullMatch: boolean;
};

export type JobDetail = JobMatch & {
  position_category: string | null;
  source_url: string | null;
  sections: Record<string, string>;
  description_text: string | null;
  /** Skill requirements with their status (languages excluded). */
  requirements: ReqMatch[];
  /** Language requirements with their status, e.g. English B2 → verified. */
  languageMatches: ReqMatch[];
  languages: LanguageReq[];
};

export type JobFilters = {
  q?: string;
  city?: string;
  workMode?: string;
  minScore?: number;
  /** "match" (default) ranks by score, "newest" by posting date. */
  sort?: "match" | "newest";
};

export type JobSearch = {
  items: JobMatch[];
  total: number;
  /**
   * Requirements of every offer in the filtered result, aligned with `items` by id.
   * Handed to gaps.ts so the dashboard needs no second query.
   */
  gapOffers: GapOffer[];
};

type OfferListRow = {
  id: string;
  title: string;
  employer: string | null;
  city: string | null;
  location: string | null;
  salary_text: string | null;
  salary_min_eur: number | null;
  employment_type: string | null;
  date_posted: string | null;
  family: string | null;
  seniority: string | null;
  junior: number;
  work_mode: string | null;
  skills_json: string;
  languages_json: string;
  flags_json: string;
};

type OfferDetailRow = OfferListRow & {
  position_category: string | null;
  source_url: string | null;
  sections_json: string;
  description_text: string | null;
};

const LIST_COLUMNS = `id, title, employer, city, location, salary_text, salary_min_eur, employment_type,
  date_posted, family, seniority, junior, work_mode, skills_json, languages_json, flags_json`;

const DETAIL_COLUMNS = `${LIST_COLUMNS}, position_category, source_url, sections_json, description_text`;

const asLevel = (value: unknown): RequirementLevel => (value === "must" ? "must" : "nice");

/** Escape LIKE wildcards so a search for "100%" or "C_" matches literally. */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function parseJsonArray(json: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseRequirements(json: string): Requirement[] {
  return parseJsonArray(json).flatMap((value) => {
    if (!isObject(value) || typeof value.name !== "string" || !value.name.trim()) return [];
    return [
      {
        name: value.name,
        requirement: asLevel(value.requirement),
        evidence: typeof value.evidence === "string" ? value.evidence : "",
      },
    ];
  });
}

export function parseLanguages(json: string): LanguageReq[] {
  return parseJsonArray(json).flatMap((value) => {
    if (!isObject(value) || typeof value.language !== "string" || !value.language.trim()) return [];
    return [
      {
        language: value.language,
        level: typeof value.level === "string" ? value.level : null,
        requirement: asLevel(value.requirement),
      },
    ];
  });
}

export function parseFlags(json: string): JobFlag[] {
  return parseJsonArray(json).flatMap((value) => {
    if (!isObject(value) || typeof value.message !== "string") return [];
    return [
      {
        flag: typeof value.flag === "string" ? value.flag : "unknown",
        severity: value.severity === "warning" ? "warning" : "info",
        label: typeof value.label === "string" ? value.label : "",
        message: value.message,
        evidence: typeof value.evidence === "string" ? value.evidence : null,
      },
    ];
  });
}

function parseSections(json: string): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!isObject(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
  } catch {
    return {};
  }
}

function toJobMatch(row: OfferListRow, result: MatchResult): JobMatch {
  return {
    id: row.id,
    title: row.title,
    employer: row.employer,
    city: row.city,
    location: row.location,
    salary_text: row.salary_text,
    salary_min_eur: row.salary_min_eur,
    employment_type: row.employment_type,
    date_posted: row.date_posted,
    family: row.family,
    seniority: row.seniority,
    junior: row.junior === 1,
    work_mode: row.work_mode,
    score: result.score,
    summary: result.summary,
    flags: parseFlags(row.flags_json),
    fullMatch: fullMatch(result),
  };
}

function buildWhere(prefs: ProfilePrefs, filters: JobFilters): { where: string; args: (string | number)[] } {
  const parts: string[] = [];
  const args: (string | number)[] = [];

  if (prefs.families.length > 0) {
    parts.push(`family IN (${prefs.families.map(() => "?").join(", ")})`);
    args.push(...prefs.families);
  }
  if (prefs.juniorOnly) parts.push("junior = 1");
  if (prefs.cities.length > 0) {
    parts.push(`(city IN (${prefs.cities.map(() => "?").join(", ")}) OR work_mode = 'remote')`);
    args.push(...prefs.cities);
  }
  if (prefs.workModes.length > 0 && prefs.workModes.length < WORK_MODES.length) {
    // Offers with an unknown work mode are never hidden — same honesty rule as unknown salary.
    parts.push(`(work_mode IN (${prefs.workModes.map(() => "?").join(", ")}) OR work_mode = 'unknown')`);
    args.push(...prefs.workModes);
  }
  if (prefs.minSalaryEur !== null) {
    // Unknown salary is not excluded — the UI shows it as "Not listed".
    parts.push("(salary_min_eur >= ? OR salary_min_eur IS NULL)");
    args.push(prefs.minSalaryEur);
  }

  if (filters.city) {
    parts.push("city = ?");
    args.push(filters.city);
  }
  if (filters.workMode) {
    parts.push("work_mode = ?");
    args.push(filters.workMode);
  }
  const q = filters.q?.trim();
  if (q) {
    parts.push(
      "(title LIKE ? ESCAPE '\\' OR employer LIKE ? ESCAPE '\\' OR skills_json LIKE ? ESCAPE '\\')",
    );
    args.push(...Array(3).fill(likePattern(q)));
  }

  return { where: parts.length > 0 ? `WHERE ${parts.join(" AND ")}` : "", args };
}

/**
 * Scores every offer that survives the SQL filters. The family chip filter is applied by the caller
 * (the dashboard needs the unfiltered set for its counts), so it is deliberately not part of `filters`.
 */
export async function searchJobs(profile: Profile, filters: JobFilters = {}): Promise<JobSearch> {
  await connection();
  return searchJobsNow(profile, filters);
}

/** The search itself, without a request scope — used by the daily search scheduler (lib/daily-search-run.ts). */
export function searchJobsNow(profile: Profile, filters: JobFilters = {}): JobSearch {
  const { where, args } = buildWhere(profile.prefs, filters);
  const rows = getDb()
    .prepare(`SELECT ${LIST_COLUMNS} FROM offers ${where} ORDER BY date_posted DESC, id DESC`)
    .all(...args) as unknown as OfferListRow[];

  const items: JobMatch[] = [];
  const gapOffers: GapOffer[] = [];
  for (const row of rows) {
    const requirements = parseRequirements(row.skills_json);
    const languages = parseLanguages(row.languages_json);
    const result = scoreOffer(requirements, languages, profile);
    if (filters.minScore !== undefined && (result.score === null || result.score < filters.minScore)) continue;
    items.push(toJobMatch(row, result));
    gapOffers.push({ id: row.id, requirements, languages });
  }

  if (filters.sort === "newest") {
    items.sort(
      (a, b) => (b.date_posted ?? "").localeCompare(a.date_posted ?? "") || b.id.localeCompare(a.id),
    );
  } else {
    items.sort(
      (a, b) =>
        (b.score ?? -1) - (a.score ?? -1) || (b.date_posted ?? "").localeCompare(a.date_posted ?? ""),
    );
  }

  return { items, total: items.length, gapOffers };
}

export async function getJob(id: string, profile: Profile): Promise<JobDetail | null> {
  await connection();
  const row = getDb()
    .prepare(`SELECT ${DETAIL_COLUMNS} FROM offers WHERE id = ?`)
    .get(id) as OfferDetailRow | undefined;
  if (!row) return null;

  const languages = parseLanguages(row.languages_json);
  const result = scoreOffer(parseRequirements(row.skills_json), languages, profile);
  const languageKeys = new Set(languages.map((language) => skillKey(language.language)));
  const isLanguage = (match: ReqMatch) => languageKeys.has(skillKey(match.requirement.name));

  return {
    ...toJobMatch(row, result),
    position_category: row.position_category,
    source_url: row.source_url,
    sections: parseSections(row.sections_json),
    description_text: row.description_text,
    requirements: result.matched.filter((match) => !isLanguage(match)),
    languageMatches: result.matched.filter(isLanguage),
    languages,
  };
}

let marketSkillCache: string[] | null = null;

/**
 * Skill names that at least two offers in the snapshot ask for (≈ 1 000). The resume claim check uses them to catch a
 * skill the student never confirmed even when this job does not mention it. Cached per process: the snapshot is static.
 */
export function marketSkillNames(): string[] {
  if (marketSkillCache) return marketSkillCache;
  const counts = new Map<string, number>();
  for (const row of getDb().prepare("SELECT skills_json FROM offers").all() as { skills_json: string }[]) {
    for (const requirement of parseRequirements(row.skills_json)) {
      counts.set(requirement.name, (counts.get(requirement.name) ?? 0) + 1);
    }
  }
  marketSkillCache = [...counts].filter(([, count]) => count >= 2).map(([name]) => name);
  return marketSkillCache;
}
