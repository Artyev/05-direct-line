// Storage for application snapshots ("What was sent": role via the application, CV version, highlighted project).
// Reads used while rendering are async and call connection() first (Cache Components).
// The snapshot of a real send is written inside recordSent's transaction (lib/applications.ts → insertSnapshotRow).
//
// Write helper for a demo seed:
//   insertSnapshot(applicationId: number, fields: SnapshotFields, createdAt?: string): number  → the cv_version stored
import type { DatabaseSync } from "node:sqlite";
import { connection } from "next/server";
import {
  asLetterLanguage,
  nextCvVersion,
  parseSkillsJson,
  type ApplicationSnapshot,
  type SnapshotFields,
} from "./application-snapshot";
import { getDb } from "./db";

type SnapshotRow = {
  application_id: number;
  cv_version: number;
  headline: string;
  highlighted_project: string | null;
  skills_json: string;
  letter_language: string | null;
  created_at: string;
};

function toSnapshot(row: SnapshotRow): ApplicationSnapshot {
  return {
    applicationId: row.application_id,
    cvVersion: row.cv_version,
    headline: row.headline,
    highlightedProject: row.highlighted_project,
    skills: parseSkillsJson(row.skills_json),
    letterLanguage: asLetterLanguage(row.letter_language),
    createdAt: row.created_at,
  };
}

/** Inserts with the next CV version on an open connection (no transaction of its own). Returns the version. */
export function insertSnapshotRow(db: DatabaseSync, applicationId: number, fields: SnapshotFields, createdAt?: string): number {
  const count = db.prepare("SELECT COUNT(*) AS n FROM application_snapshots").get() as { n: number };
  const version = nextCvVersion(count.n);
  db.prepare(
    `INSERT INTO application_snapshots
       (application_id, cv_version, headline, highlighted_project, skills_json, letter_language, created_at)
     VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')))`,
  ).run(
    applicationId,
    version,
    fields.headline,
    fields.highlightedProject,
    JSON.stringify(fields.skills),
    fields.letterLanguage,
    createdAt ?? null,
  );
  return version;
}

/** Demo-seed helper: stores the snapshot of an already recorded application. Throws on a duplicate. */
export function insertSnapshot(applicationId: number, fields: SnapshotFields, createdAt?: string): number {
  return insertSnapshotRow(getDb(), applicationId, fields, createdAt);
}

export async function getSnapshot(applicationId: number): Promise<ApplicationSnapshot | null> {
  await connection();
  const row = getDb()
    .prepare("SELECT * FROM application_snapshots WHERE application_id = ?")
    .get(applicationId) as SnapshotRow | undefined;
  return row ? toSnapshot(row) : null;
}

export async function listSnapshots(): Promise<ApplicationSnapshot[]> {
  await connection();
  const rows = getDb()
    .prepare("SELECT * FROM application_snapshots ORDER BY cv_version ASC")
    .all() as unknown as SnapshotRow[];
  return rows.map(toSnapshot);
}
