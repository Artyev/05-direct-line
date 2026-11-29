// The single candidate profile (the prototype is single-user): types and SQLite access.
// Reads used while rendering are async and call connection() first (Cache Components);
// writes are synchronous and are called from Server Actions or the demo loader.
// The profile starts EMPTY — the user journey begins at onboarding.
import type { DatabaseSync } from "node:sqlite";
import { connection } from "next/server";
import type { SendMode } from "./application-input";
import { getDb } from "./db";
import type { ProfileSkill, SkillStatus, SourceKind } from "./matching";
import { SKILL_STATUSES, SOURCE_KINDS, WORK_MODES } from "./profile-input";
import { skillKey } from "./skills";

export type WorkMode = "remote" | "hybrid" | "onsite";

export type ProfilePrefs = {
  families: string[];
  cities: string[];
  workModes: WorkMode[];
  minSalaryEur: number | null;
  juniorOnly: boolean;
  sendMode: SendMode;
  autoThreshold: number;
};

export const DEFAULT_PREFS: ProfilePrefs = {
  families: [],
  cities: [],
  workModes: ["remote", "hybrid", "onsite"],
  minSalaryEur: null,
  juniorOnly: true,
  sendMode: "review",
  autoThreshold: 85,
};

export type ProfileSkillRow = ProfileSkill & { id: number; updatedAt: string };

export type Profile = {
  name: string;
  email: string;
  city: string;
  headline: string;
  summary: string | null;
  prefs: ProfilePrefs;
  skills: ProfileSkillRow[];
  createdAt: string;
  updatedAt: string;
};

export type ProfileIdentity = { name: string; email: string; city: string; headline: string };

export type ProfileSkillInput = {
  name: string;
  status: SkillStatus;
  sourceKind: SourceKind;
  sourceRef?: string | null;
  evidence?: string | null;
  contribution?: string | null;
};

export type Project = {
  id: number;
  name: string;
  url: string | null;
  isPublic: boolean;
  description: string | null;
  sourceKind: SourceKind;
  verified: boolean;
  updatedAt: string;
};

export type ProjectInput = {
  id?: number;
  name: string;
  url?: string | null;
  isPublic?: boolean;
  description?: string | null;
  sourceKind: SourceKind;
  verified?: boolean;
};

type ProfileRow = {
  name: string;
  email: string;
  city: string;
  headline: string;
  summary: string | null;
  prefs_json: string;
  created_at: string;
  updated_at: string;
};

type SkillRow = {
  id: number;
  name: string;
  skill_key: string;
  status: string;
  source_kind: string;
  source_ref: string | null;
  evidence: string | null;
  contribution: string | null;
  updated_at: string;
};

type ProjectRow = {
  id: number;
  name: string;
  url: string | null;
  is_public: number;
  description: string | null;
  source_kind: string;
  verified: number;
  updated_at: string;
};

const nowIso = () => new Date().toISOString();

const asStatus = (value: string): SkillStatus =>
  SKILL_STATUSES.includes(value as SkillStatus) ? (value as SkillStatus) : "needs_review";

const asSourceKind = (value: string): SourceKind =>
  SOURCE_KINDS.includes(value as SourceKind) ? (value as SourceKind) : "manual";

const asWorkMode = (value: unknown): value is WorkMode =>
  typeof value === "string" && WORK_MODES.includes(value as WorkMode);

/** Stored JSON is trusted but never assumed: unknown shapes fall back to the defaults. */
function parsePrefs(json: string): ProfilePrefs {
  try {
    const raw = JSON.parse(json) as Partial<ProfilePrefs>;
    return {
      families: Array.isArray(raw.families)
        ? raw.families.filter((family): family is string => typeof family === "string")
        : [],
      cities: Array.isArray(raw.cities) ? raw.cities.filter((city): city is string => typeof city === "string") : [],
      workModes: Array.isArray(raw.workModes) ? raw.workModes.filter(asWorkMode) : [...DEFAULT_PREFS.workModes],
      minSalaryEur: typeof raw.minSalaryEur === "number" ? raw.minSalaryEur : null,
      juniorOnly: typeof raw.juniorOnly === "boolean" ? raw.juniorOnly : DEFAULT_PREFS.juniorOnly,
      sendMode: raw.sendMode === "auto" ? "auto" : "review",
      autoThreshold: typeof raw.autoThreshold === "number" ? raw.autoThreshold : DEFAULT_PREFS.autoThreshold,
    };
  } catch {
    return { ...DEFAULT_PREFS, workModes: [...DEFAULT_PREFS.workModes] };
  }
}

function readSkills(db: DatabaseSync): ProfileSkillRow[] {
  const rows = db
    .prepare(
      `SELECT id, name, skill_key, status, source_kind, source_ref, evidence, contribution, updated_at
       FROM profile_skills ORDER BY name COLLATE NOCASE`,
    )
    .all() as unknown as SkillRow[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    key: row.skill_key,
    status: asStatus(row.status),
    source_kind: asSourceKind(row.source_kind),
    source_ref: row.source_ref,
    evidence: row.evidence,
    contribution: row.contribution,
    updatedAt: row.updated_at,
  }));
}

function readProjects(db: DatabaseSync): Project[] {
  const rows = db
    .prepare(
      `SELECT id, name, url, is_public, description, source_kind, verified, updated_at
       FROM projects ORDER BY id`,
    )
    .all() as unknown as ProjectRow[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    url: row.url,
    isPublic: row.is_public === 1,
    description: row.description,
    sourceKind: asSourceKind(row.source_kind),
    verified: row.verified === 1,
    updatedAt: row.updated_at,
  }));
}

function readProfile(db: DatabaseSync): Profile | null {
  const row = db
    .prepare(
      `SELECT name, email, city, headline, summary, prefs_json, created_at, updated_at
       FROM profile WHERE id = 1`,
    )
    .get() as ProfileRow | undefined;
  if (!row) return null;
  return {
    name: row.name,
    email: row.email,
    city: row.city,
    headline: row.headline,
    summary: row.summary,
    prefs: parsePrefs(row.prefs_json),
    skills: readSkills(db),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getProfile(): Promise<Profile | null> {
  await connection();
  return readProfile(getDb());
}

/** The profile without a request scope — used by the daily search scheduler. */
export function getProfileNow(): Profile | null {
  return readProfile(getDb());
}

export async function listProfileSkills(): Promise<ProfileSkillRow[]> {
  await connection();
  return readSkills(getDb());
}

export async function listProjects(): Promise<Project[]> {
  await connection();
  return readProjects(getDb());
}

/** Creates the profile with the default preferences; re-running updates only the identity fields. */
export function createProfile(input: ProfileIdentity): void {
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO profile (id, name, email, city, headline, summary, prefs_json, created_at, updated_at)
       VALUES (1, ?, ?, ?, ?, NULL, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, email = excluded.email, city = excluded.city,
         headline = excluded.headline, updated_at = excluded.updated_at`,
    )
    .run(input.name, input.email, input.city, input.headline, JSON.stringify(DEFAULT_PREFS), now, now);
}

/** Deletes the profile and everything that belongs to the person (skills, projects, imports, interview, resumes, applications). Not wrapped in its own transaction so callers (loadDemoProfile) can include it in theirs. */
export function resetProfile(): void {
  // Everything that belongs to the person goes with the profile (FigJam T22: no data from a previous profile
  // may leak into the next one). JobBoard's own records (board_applications) stay — the portal owns them.
  getDb().exec(`
    DELETE FROM application_events; DELETE FROM dl_applications; DELETE FROM resumes;
    DELETE FROM skill_proposals; DELETE FROM imports; DELETE FROM weekly_goals; DELETE FROM interview_messages;
    DELETE FROM profile_skills; DELETE FROM projects; DELETE FROM profile;
    DELETE FROM application_snapshots; DELETE FROM inbox_emails;
    DELETE FROM settings WHERE key IN ('email_connected', 'email_synced_at', 'email_sync_count', 'cohort_opt_in', 'search_enabled', 'search_time');
    DELETE FROM search_runs;
  `);
}

export function saveProfilePrefs(prefs: ProfilePrefs): void {
  getDb()
    .prepare("UPDATE profile SET prefs_json = ?, updated_at = ? WHERE id = 1")
    .run(JSON.stringify(prefs), nowIso());
}

export function deleteProfileSkill(key: string): void {
  getDb().prepare("DELETE FROM profile_skills WHERE skill_key = ?").run(key);
}

/** Insert or update by canonical skill key (see skills.ts). Input must be validated first. */
export function upsertProfileSkill(input: ProfileSkillInput): void {
  getDb()
    .prepare(
      `INSERT INTO profile_skills (name, skill_key, status, source_kind, source_ref, evidence, contribution, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(skill_key) DO UPDATE SET
         name = excluded.name, status = excluded.status, source_kind = excluded.source_kind,
         source_ref = excluded.source_ref, evidence = excluded.evidence,
         contribution = excluded.contribution, updated_at = excluded.updated_at`,
    )
    .run(
      input.name.trim(),
      skillKey(input.name),
      input.status,
      input.sourceKind,
      input.sourceRef ?? null,
      input.evidence ?? null,
      input.contribution ?? null,
      nowIso(),
    );
}

/** Changes only the status (and optionally the personal contribution) of an existing skill. */
export function setSkillStatus(key: string, status: SkillStatus, contribution?: string | null): void {
  getDb()
    .prepare(
      `UPDATE profile_skills
       SET status = ?, contribution = COALESCE(?, contribution), updated_at = ?
       WHERE skill_key = ?`,
    )
    .run(status, contribution ?? null, nowIso(), key);
}

export function upsertProject(input: ProjectInput): void {
  const db = getDb();
  const now = nowIso();
  if (input.id !== undefined) {
    db.prepare(
      `UPDATE projects
       SET name = ?, url = ?, is_public = ?, description = ?, source_kind = ?, verified = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      input.name,
      input.url ?? null,
      input.isPublic ? 1 : 0,
      input.description ?? null,
      input.sourceKind,
      input.verified ? 1 : 0,
      now,
      input.id,
    );
    return;
  }
  db.prepare(
    `INSERT INTO projects (name, url, is_public, description, source_kind, verified, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.name,
    input.url ?? null,
    input.isPublic ? 1 : 0,
    input.description ?? null,
    input.sourceKind,
    input.verified ? 1 : 0,
    now,
  );
}
