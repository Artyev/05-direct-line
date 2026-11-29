// Storage of daily search runs and their report e-mails (`search_runs`).
// The report is SIMULATED as an e-mail: it is stored and shown in the app, never sent (no mail server configured).
// Writes are synchronous (scheduler, Server Actions, demo seed); reads used while rendering call connection() first.
import { connection } from "next/server";
import type { DatabaseSync } from "node:sqlite";
import { getDb } from "./db";
import type { Report } from "./daily-search";

export type SearchRun = {
  id: number;
  runAt: string;
  trigger: "schedule" | "manual";
  total: number;
  added: number;
  movedUp: number;
  report: Report;
};

type Row = {
  id: number;
  run_at: string;
  trigger: string;
  total: number;
  added: number;
  moved_up: number;
  report_to: string;
  report_subject: string;
  report_body: string;
};

const toRun = (row: Row): SearchRun => ({
  id: row.id,
  runAt: row.run_at,
  trigger: row.trigger === "schedule" ? "schedule" : "manual",
  total: row.total,
  added: row.added,
  movedUp: row.moved_up,
  report: { to: row.report_to, subject: row.report_subject, body: row.report_body },
});

const COLUMNS = "id, run_at, trigger, total, added, moved_up, report_to, report_subject, report_body";

export type NewSearchRun = {
  runAt: string;
  trigger: "schedule" | "manual";
  total: number;
  added: number;
  movedUp: number;
  scores: Record<string, number | null>;
  report: Report;
};

/** Stores one run and returns its id. */
export function insertSearchRun(run: NewSearchRun, db: DatabaseSync = getDb()): number {
  const result = db
    .prepare(
      `INSERT INTO search_runs (run_at, trigger, total, added, moved_up, scores_json, report_to, report_subject, report_body)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(run.runAt, run.trigger, run.total, run.added, run.movedUp, JSON.stringify(run.scores), run.report.to, run.report.subject, run.report.body);
  return Number(result.lastInsertRowid);
}

/** The latest run's time and scores (job id → score), for the scheduler and the next diff; null before the first run. */
export function latestRunState(
  db: DatabaseSync = getDb(),
): { id: number; runAt: string; subject: string; scores: Record<string, number | null> } | null {
  const row = db
    .prepare("SELECT id, run_at, report_subject, scores_json FROM search_runs ORDER BY run_at DESC, id DESC LIMIT 1")
    .get() as { id: number; run_at: string; report_subject: string; scores_json: string } | undefined;
  if (!row) return null;
  let scores: Record<string, number | null> = {};
  try {
    const parsed: unknown = JSON.parse(row.scores_json);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) scores = parsed as Record<string, number | null>;
  } catch {
    // A malformed row is treated as "no previous scores": the next report then lists every job as new.
  }
  return { id: row.id, runAt: row.run_at, subject: row.report_subject, scores };
}

export async function listSearchRuns(limit = 20): Promise<SearchRun[]> {
  await connection();
  const rows = getDb()
    .prepare(`SELECT ${COLUMNS} FROM search_runs ORDER BY run_at DESC, id DESC LIMIT ?`)
    .all(limit) as unknown as Row[];
  return rows.map(toRun);
}

export async function getSearchRun(id: number): Promise<SearchRun | null> {
  await connection();
  const row = getDb().prepare(`SELECT ${COLUMNS} FROM search_runs WHERE id = ?`).get(id) as Row | undefined;
  return row ? toRun(row) : null;
}
