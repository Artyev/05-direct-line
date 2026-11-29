// Storage for applications Direct Line sent to JobBoard, plus their status history.
// Reads used while rendering are async and call connection() first (Cache Components);
// writes are synchronous and are called from Server Actions / send-application.ts.
import type { DatabaseSync } from "node:sqlite";
import { connection } from "next/server";
import type { SendMode } from "./application-input";
import type { SnapshotFields } from "./application-snapshot";
import { getDb } from "./db";
import { insertSnapshotRow } from "./snapshots";

export const APPLICATION_STATUSES = ["sent", "interview", "rejected", "offer"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type EventKind = "sent" | "reply";

export type ApplicationEvent = {
  id: number;
  kind: EventKind;
  status: ApplicationStatus | null;
  title: string;
  body: string | null;
  simulated: boolean;
  at: string;
};

export type Application = {
  id: number;
  offerId: string;
  boardApplicationId: number | null;
  status: ApplicationStatus;
  mode: SendMode;
  matchScore: number | null;
  resumeGeneratedAt: string | null;
  sentAt: string;
  removedClaims: number;
  /** Joined from `offers` for the table; null when the offer vanished from the seed. */
  title: string;
  employer: string | null;
};

export type ApplicationWithEvents = Application & { events: ApplicationEvent[] };

export type ApplicationCounts = Record<"all" | ApplicationStatus, number>;

type ApplicationRow = {
  id: number;
  offer_id: string;
  board_application_id: number | null;
  status: string;
  mode: string;
  match_score: number | null;
  resume_generated_at: string | null;
  sent_at: string;
  removed_claims: number;
  title: string | null;
  employer: string | null;
};

type EventRow = {
  id: number;
  kind: string;
  status: string | null;
  title: string;
  body: string | null;
  simulated: number;
  at: string;
};

const SELECT_APPLICATION = `SELECT a.id, a.offer_id, a.board_application_id, a.status, a.mode, a.match_score,
  a.resume_generated_at, a.sent_at, a.removed_claims, o.title, o.employer
  FROM dl_applications a LEFT JOIN offers o ON o.id = a.offer_id`;

const asStatus = (value: string): ApplicationStatus =>
  APPLICATION_STATUSES.includes(value as ApplicationStatus) ? (value as ApplicationStatus) : "sent";

const asMode = (value: string): SendMode => (value === "auto" ? "auto" : "review");

function toApplication(row: ApplicationRow): Application {
  return {
    id: row.id,
    offerId: row.offer_id,
    boardApplicationId: row.board_application_id,
    status: asStatus(row.status),
    mode: asMode(row.mode),
    matchScore: row.match_score,
    resumeGeneratedAt: row.resume_generated_at,
    sentAt: row.sent_at,
    removedClaims: row.removed_claims,
    title: row.title ?? row.offer_id,
    employer: row.employer,
  };
}

function toEvent(row: EventRow): ApplicationEvent {
  return {
    id: row.id,
    kind: row.kind === "reply" ? "reply" : "sent",
    status: row.status ? asStatus(row.status) : null,
    title: row.title,
    body: row.body,
    simulated: row.simulated === 1,
    at: row.at,
  };
}

export type RecordSentInput = {
  offerId: string;
  boardApplicationId: number | null;
  mode: SendMode;
  matchScore: number | null;
  resumeGeneratedAt: string | null;
  removedClaims: number;
  /** "What was sent" — stored in the same transaction as the application (lib/snapshots.ts). */
  snapshot?: SnapshotFields;
};

/** Stores a successful send, its first event and its snapshot. Returns the new row id. Throws on a duplicate offer. */
export function recordSent(input: RecordSentInput): number {
  const db = getDb();
  const at = new Date().toISOString();
  db.exec("BEGIN");
  try {
    const result = db
      .prepare(
        `INSERT INTO dl_applications
           (offer_id, board_application_id, status, mode, match_score, resume_generated_at, sent_at, removed_claims)
         VALUES (?, ?, 'sent', ?, ?, ?, ?, ?)`,
      )
      .run(
        input.offerId,
        input.boardApplicationId,
        input.mode,
        input.matchScore,
        input.resumeGeneratedAt,
        at,
        input.removedClaims,
      );
    const id = Number(result.lastInsertRowid);
    db.prepare(
      `INSERT INTO application_events (application_id, kind, status, title, body, simulated, at)
       VALUES (?, 'sent', 'sent', ?, ?, 0, ?)`,
    ).run(
      id,
      input.mode === "auto" ? "Sent automatically by JobMaxxer" : "Approved and sent by you",
      "Delivered to JobBoard, our simulated portal. Nothing was sent to a real employer.",
      at,
    );
    if (input.snapshot) insertSnapshotRow(db, id, input.snapshot, at);
    db.exec("COMMIT");
    return id;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** The application for an offer, if it was already sent. */
export async function findApplicationByOffer(offerId: string): Promise<Application | null> {
  await connection();
  const row = getDb()
    .prepare(`${SELECT_APPLICATION} WHERE a.offer_id = ?`)
    .get(offerId) as ApplicationRow | undefined;
  return row ? toApplication(row) : null;
}

export async function listApplications(filters: { status?: ApplicationStatus; q?: string } = {}): Promise<Application[]> {
  await connection();
  const parts: string[] = [];
  const args: string[] = [];
  if (filters.status) {
    parts.push("a.status = ?");
    args.push(filters.status);
  }
  const q = filters.q?.trim();
  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    parts.push("(o.title LIKE ? ESCAPE '\\' OR o.employer LIKE ? ESCAPE '\\')");
    args.push(pattern, pattern);
  }
  const where = parts.length > 0 ? `WHERE ${parts.join(" AND ")}` : "";
  const rows = getDb()
    .prepare(`${SELECT_APPLICATION} ${where} ORDER BY a.sent_at DESC, a.id DESC`)
    .all(...args) as unknown as ApplicationRow[];
  return rows.map(toApplication);
}

export async function getApplication(id: number): Promise<ApplicationWithEvents | null> {
  await connection();
  const row = getDb()
    .prepare(`${SELECT_APPLICATION} WHERE a.id = ?`)
    .get(id) as ApplicationRow | undefined;
  if (!row) return null;
  const events = getDb()
    .prepare(
      `SELECT id, kind, status, title, body, simulated, at FROM application_events
       WHERE application_id = ? ORDER BY at DESC, id DESC`,
    )
    .all(id) as unknown as EventRow[];
  return { ...toApplication(row), events: events.map(toEvent) };
}

export type ReplyInput = { status: ApplicationStatus | null; title: string; body: string; simulated: boolean };

/** Inserts a reply event and moves the status, on an open connection (no transaction of its own). */
export function insertReplyRow(db: DatabaseSync, applicationId: number, reply: ReplyInput, at: string): void {
  db.prepare(
    `INSERT INTO application_events (application_id, kind, status, title, body, simulated, at)
     VALUES (?, 'reply', ?, ?, ?, ?, ?)`,
  ).run(applicationId, reply.status, reply.title, reply.body, reply.simulated ? 1 : 0, at);
  if (reply.status) db.prepare("UPDATE dl_applications SET status = ? WHERE id = ?").run(reply.status, applicationId);
}

/** Adds a reply event; a non-null status moves the application to it ("no reply" weeks keep the status). */
export function addReply(applicationId: number, reply: ReplyInput): void {
  const db = getDb();
  const at = new Date().toISOString();
  db.exec("BEGIN");
  try {
    insertReplyRow(db, applicationId, reply, at);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** How many applications still wait for a reply — without a request scope, for the daily search report. */
export function countAwaitingReplyNow(): number {
  const row = getDb().prepare("SELECT COUNT(*) AS n FROM dl_applications WHERE status = 'sent'").get() as { n: number };
  return row.n;
}

/** Applications that can still get a reply: awaiting one ("sent") or in the interview stage. */
export async function listOpenApplications(): Promise<Application[]> {
  await connection();
  const rows = getDb()
    .prepare(`${SELECT_APPLICATION} WHERE a.status IN ('sent', 'interview') ORDER BY a.sent_at ASC`)
    .all() as unknown as ApplicationRow[];
  return rows.map(toApplication);
}

/** Number of simulated weeks already played for an application (= its simulated reply events). */
export function simulatedWeeks(applicationId: number): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS n FROM application_events WHERE application_id = ? AND kind = 'reply' AND simulated = 1")
    .get(applicationId) as { n: number } | undefined;
  return row?.n ?? 0;
}

export async function countsByStatus(): Promise<ApplicationCounts> {
  await connection();
  const rows = getDb()
    .prepare("SELECT status, COUNT(*) AS n FROM dl_applications GROUP BY status")
    .all() as unknown as { status: string; n: number }[];
  const counts: ApplicationCounts = { all: 0, sent: 0, interview: 0, rejected: 0, offer: 0 };
  for (const row of rows) {
    const status = asStatus(row.status);
    counts[status] += row.n;
    counts.all += row.n;
  }
  return counts;
}

/** Every application with its events — used by the Hassle Receipt (measured numbers only). */
export async function listApplicationsWithEvents(): Promise<ApplicationWithEvents[]> {
  await connection();
  const rows = getDb()
    .prepare(`${SELECT_APPLICATION} ORDER BY a.sent_at ASC`)
    .all() as unknown as ApplicationRow[];
  const eventRows = getDb()
    .prepare("SELECT id, kind, status, title, body, simulated, at, application_id FROM application_events ORDER BY at ASC, id ASC")
    .all() as unknown as (EventRow & { application_id: number })[];
  const byApplication = new Map<number, ApplicationEvent[]>();
  for (const row of eventRows) {
    const list = byApplication.get(row.application_id) ?? [];
    list.push(toEvent(row));
    byApplication.set(row.application_id, list);
  }
  return rows.map((row) => ({ ...toApplication(row), events: byApplication.get(row.id) ?? [] }));
}

