// SQLite access via Node's built-in driver (no native dependency).
//
// The database (data/directline.db, git-ignored) is created on first use from the committed
// seed file data/board_offers.json.gz. The `offers` table is reloaded whenever the seed file
// changes; `board_applications` (simulated applications) is never dropped.
import { DatabaseSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "..", "data");
const DB_PATH = process.env.DL_DB_PATH ?? path.join(DATA_DIR, "directline.db");
const SEED_PATH = process.env.DL_SEED_PATH ?? path.join(DATA_DIR, "board_offers.json.gz");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  employer TEXT,
  location TEXT,
  city TEXT,
  salary_text TEXT,
  salary_min_eur REAL,
  employment_type TEXT,
  date_posted TEXT,
  position_category TEXT,
  source_url TEXT,
  sections_json TEXT NOT NULL,
  description_text TEXT,
  family TEXT,
  seniority TEXT,
  junior INTEGER NOT NULL,
  work_mode TEXT,
  skills_json TEXT NOT NULL,
  languages_json TEXT NOT NULL,
  flags_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS offers_city ON offers(city);
CREATE INDEX IF NOT EXISTS offers_date ON offers(date_posted);
CREATE TABLE IF NOT EXISTS board_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  candidate_email TEXT NOT NULL,
  cv_filename TEXT,
  cv_mime TEXT,
  cv_blob BLOB,
  cv_text TEXT,
  cover_letter TEXT,
  source TEXT NOT NULL,             -- 'board-form' | 'direct-line'
  mode TEXT,                        -- direct-line only: 'review' | 'auto'
  match_score INTEGER,
  status TEXT NOT NULL DEFAULT 'received',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS board_applications_offer ON board_applications(offer_id);
CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  city TEXT NOT NULL,
  headline TEXT NOT NULL,
  summary TEXT,
  prefs_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS profile_skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  skill_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  source_kind TEXT NOT NULL,
  source_ref TEXT,
  evidence TEXT,
  contribution TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT,
  is_public INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  source_kind TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS imports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_kind TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok','failed')),
  message TEXT,
  skills_found INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE TABLE IF NOT EXISTS skill_proposals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  import_id INTEGER NOT NULL,
  skill_name TEXT NOT NULL,
  skill_key TEXT NOT NULL,
  source_kind TEXT NOT NULL,
  source_ref TEXT,
  evidence TEXT NOT NULL,
  actor TEXT NOT NULL CHECK (actor IN ('user','ai','unclear')),
  question TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','accepted','dismissed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS skill_proposals_state ON skill_proposals(state);
CREATE TABLE IF NOT EXISTS skill_guides (
  skill_key TEXT PRIMARY KEY,
  blurb TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  starter TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE TABLE IF NOT EXISTS resumes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id TEXT NOT NULL UNIQUE,
  draft_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS dl_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id TEXT NOT NULL UNIQUE,
  board_application_id INTEGER,
  status TEXT NOT NULL CHECK (status IN ('sent','interview','rejected','offer')),
  mode TEXT NOT NULL,
  match_score INTEGER,
  resume_generated_at TEXT,
  sent_at TEXT NOT NULL,
  removed_claims INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS application_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('sent','reply')),
  status TEXT,
  title TEXT NOT NULL,
  body TEXT,
  simulated INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS application_events_app ON application_events(application_id);
CREATE TABLE IF NOT EXISTS weekly_goals (
  id TEXT PRIMARY KEY,
  week_start TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('practice','extend','build')),
  title TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested','accepted','done','skipped')),
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS weekly_goals_week ON weekly_goals(week_start);
CREATE TABLE IF NOT EXISTS interview_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL CHECK (role IN ('bot','student')),
  body TEXT NOT NULL,
  meta_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
-- What was sent: one snapshot per sent application (lib/snapshots.ts). cv_version = snapshots so far + 1.
CREATE TABLE IF NOT EXISTS application_snapshots (
  application_id INTEGER PRIMARY KEY,
  cv_version INTEGER NOT NULL,
  headline TEXT NOT NULL,
  highlighted_project TEXT,
  skills_json TEXT NOT NULL,
  letter_language TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
-- SIMULATED demo inbox (lib/inbox.ts). application_id is set once an email is applied to an application;
-- dismissed = the user said "not about my applications".
CREATE TABLE IF NOT EXISTS inbox_emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_name TEXT,
  from_address TEXT,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  received_at TEXT NOT NULL,
  application_id INTEGER,
  match_kind TEXT CHECK (match_kind IN ('interview','rejected','offer','other')),
  simulated INTEGER NOT NULL DEFAULT 1,
  dismissed INTEGER NOT NULL DEFAULT 0
);
-- Small key/value settings (lib/settings.ts): email_connected, email_synced_at, email_sync_count, cohort_opt_in.
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS search_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_at TEXT NOT NULL,
  trigger TEXT NOT NULL CHECK (trigger IN ('schedule','manual')),
  total INTEGER NOT NULL,
  added INTEGER NOT NULL,
  moved_up INTEGER NOT NULL,
  scores_json TEXT NOT NULL,
  report_to TEXT NOT NULL,
  report_subject TEXT NOT NULL,
  report_body TEXT NOT NULL
);
`;

type SeedOffer = {
  id: string; title: string; employer: string | null; location: string | null; city: string | null;
  salary_text: string | null; salary_min_eur: number | null; employment_type: string | null;
  date_posted: string | null; position_category: string | null; source_url: string | null;
  sections: Record<string, string>; description_text: string | null; family: string | null;
  seniority: string | null; junior: boolean; work_mode: string | null;
  skills: unknown[]; languages: unknown[]; flags: unknown[];
};

function readSeed(): SeedOffer[] {
  let raw: Buffer;
  try {
    raw = fs.readFileSync(/*turbopackIgnore: true*/ SEED_PATH);
  } catch {
    throw new Error(`JobBoard seed file not found at ${SEED_PATH}. It is part of the repository (data/board_offers.json.gz); see README.`);
  }
  const seed = JSON.parse(gunzipSync(raw).toString("utf8")) as { offers?: unknown };
  if (!Array.isArray(seed.offers)) throw new Error(`JobBoard seed file ${SEED_PATH} has no "offers" array.`);
  return seed.offers as SeedOffer[];
}

function seedIfNeeded(db: DatabaseSync) {
  const stat = fs.existsSync(/*turbopackIgnore: true*/ SEED_PATH) ? fs.statSync(/*turbopackIgnore: true*/ SEED_PATH) : null;
  const version = stat ? `${stat.size}:${stat.mtimeMs}` : "missing";
  const current = db.prepare("SELECT value FROM meta WHERE key = 'seed_version'").get() as { value: string } | undefined;
  if (current?.value === version) return;

  const seed = { offers: readSeed() };
  const insert = db.prepare(
    `INSERT INTO offers VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  );
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM offers");
    for (const o of seed.offers) {
      insert.run(
        o.id, o.title, o.employer, o.location, o.city, o.salary_text, o.salary_min_eur, o.employment_type,
        o.date_posted, o.position_category, o.source_url, JSON.stringify(o.sections), o.description_text,
        o.family, o.seniority, o.junior ? 1 : 0, o.work_mode, JSON.stringify(o.skills),
        JSON.stringify(o.languages), JSON.stringify(o.flags),
      );
    }
    db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seed_version', ?)").run(version);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** Adds a column to an existing table when it is missing (SQLite has no ADD COLUMN IF NOT EXISTS). */
function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as { name: string }[];
  if (columns.some((entry) => entry.name === column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!db) {
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(DB_PATH), { recursive: true });
    const conn = new DatabaseSync(DB_PATH);
    conn.exec("PRAGMA journal_mode = WAL;");
    conn.exec(SCHEMA);
    ensureColumn(conn, "resumes", "created_at", "TEXT");
    seedIfNeeded(conn);
    db = conn;
  }
  return db;
}

