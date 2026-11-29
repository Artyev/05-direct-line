// Storage for the SIMULATED demo inbox (`inbox_emails`). Nothing here reads a real mailbox.
// Reads used while rendering are async and call connection() first (Cache Components);
// writes are synchronous and are called from Server Actions (app/(app)/applications/inbox-actions.ts) or a demo seed.
//
// Write helper for a demo seed:
//   insertInboxEmail(email: NewInboxEmail): number  → the new email id (simulated defaults to true)
// Applying an email: applyEmailToApplication(emailId, applicationId, kind, note) — one transaction that links the
// email, adds the event and moves the status; it only acts on an unlinked email, so it can never apply twice.
import { connection } from "next/server";
import { insertReplyRow } from "./applications";
import { getDb } from "./db";
import { EMAIL_KINDS, statusForKind, type EmailKind } from "./email-match";

export type InboxEmail = {
  id: number;
  fromName: string | null;
  fromAddress: string | null;
  subject: string;
  body: string;
  receivedAt: string;
  applicationId: number | null;
  matchKind: EmailKind | null;
  simulated: boolean;
  dismissed: boolean;
};

export type NewInboxEmail = {
  fromName: string | null;
  fromAddress: string | null;
  subject: string;
  body: string;
  receivedAt: string;
  applicationId?: number | null;
  matchKind?: EmailKind | null;
  simulated?: boolean;
};

type EmailRow = {
  id: number;
  from_name: string | null;
  from_address: string | null;
  subject: string;
  body: string;
  received_at: string;
  application_id: number | null;
  match_kind: string | null;
  simulated: number;
  dismissed: number;
};

const asKind = (value: string | null): EmailKind | null =>
  value && (EMAIL_KINDS as readonly string[]).includes(value) ? (value as EmailKind) : null;

function toEmail(row: EmailRow): InboxEmail {
  return {
    id: row.id,
    fromName: row.from_name,
    fromAddress: row.from_address,
    subject: row.subject,
    body: row.body,
    receivedAt: row.received_at,
    applicationId: row.application_id,
    matchKind: asKind(row.match_kind),
    simulated: row.simulated === 1,
    dismissed: row.dismissed === 1,
  };
}

export function insertInboxEmail(email: NewInboxEmail): number {
  const result = getDb()
    .prepare(
      `INSERT INTO inbox_emails (from_name, from_address, subject, body, received_at, application_id, match_kind, simulated)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      email.fromName,
      email.fromAddress,
      email.subject,
      email.body,
      email.receivedAt,
      email.applicationId ?? null,
      email.matchKind ?? null,
      email.simulated === false ? 0 : 1,
    );
  return Number(result.lastInsertRowid);
}

/** Synchronous read for Server Actions (no render). */
export function readInboxEmails(): InboxEmail[] {
  const rows = getDb()
    .prepare("SELECT * FROM inbox_emails ORDER BY received_at DESC, id DESC")
    .all() as unknown as EmailRow[];
  return rows.map(toEmail);
}

export async function listInboxEmails(): Promise<InboxEmail[]> {
  await connection();
  return readInboxEmails();
}

export function findInboxEmail(id: number): InboxEmail | null {
  const row = getDb().prepare("SELECT * FROM inbox_emails WHERE id = ?").get(id) as EmailRow | undefined;
  return row ? toEmail(row) : null;
}

/**
 * Links an email to an application, adds a reply event and moves the status (interview / rejected / offer).
 * Returns false when the email is unknown, already linked or dismissed — nothing is written then.
 */
export function applyEmailToApplication(emailId: number, applicationId: number, kind: EmailKind, note: string): boolean {
  const db = getDb();
  db.exec("BEGIN");
  try {
    const linked = db
      .prepare(
        "UPDATE inbox_emails SET application_id = ?, match_kind = ? WHERE id = ? AND application_id IS NULL AND dismissed = 0",
      )
      .run(applicationId, kind, emailId);
    if (Number(linked.changes) === 0) {
      db.exec("ROLLBACK");
      return false;
    }
    const email = db.prepare("SELECT subject, simulated FROM inbox_emails WHERE id = ?").get(emailId) as {
      subject: string;
      simulated: number;
    };
    insertReplyRow(
      db,
      applicationId,
      { status: statusForKind(kind), title: `Email: ${email.subject}`, body: note, simulated: email.simulated === 1 },
      new Date().toISOString(),
    );
    db.exec("COMMIT");
    return true;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** "Not about my applications" — the email stays in the inbox but is no longer offered for confirmation. */
export function dismissInboxEmail(emailId: number): boolean {
  const result = getDb()
    .prepare("UPDATE inbox_emails SET dismissed = 1 WHERE id = ? AND application_id IS NULL")
    .run(emailId);
  return Number(result.changes) > 0;
}
