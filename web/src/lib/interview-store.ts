// Storage for the skills interview: the chat transcript (interview_messages) and the saves it makes, each with a
// snapshot so Undo can restore the exact previous state. Writes are synchronous (Server Actions); reads used while
// rendering are async and call connection() first (Cache Components).
import { connection } from "next/server";
import { getDb } from "./db";
import {
  buildQueue,
  parseMeta,
  type InterviewDecision,
  type InterviewQuestion,
  type MessageMeta,
  type PendingUpdate,
  type SkillSnapshot,
  type TranscriptEntry,
  type UndoInfo,
} from "./interview";
import { searchJobs } from "./jobs";
import type { SkillStatus } from "./matching";
import { getProfile, setSkillStatus, upsertProfileSkill } from "./profile";
import { offerKeySets } from "./proposal-priority";
import { listOpenProposals, resolveProposal } from "./proposals";
import { skillKey } from "./skills";

export type NewMessage = { role: "bot" | "student"; body: string; meta: MessageMeta };

type MessageRow = { id: number; role: string; body: string; meta_json: string | null; created_at: string };

type SkillRow = {
  name: string;
  skill_key: string;
  status: SkillStatus;
  source_kind: string;
  source_ref: string | null;
  evidence: string | null;
  contribution: string | null;
  updated_at: string;
};

const toEntry = (row: MessageRow): TranscriptEntry => ({
  id: row.id,
  role: row.role === "student" ? "student" : "bot",
  body: row.body,
  meta: parseMeta(row.meta_json),
  createdAt: row.created_at,
});

/** Synchronous read for Server Actions. */
export function readTranscript(): TranscriptEntry[] {
  const rows = getDb()
    .prepare("SELECT id, role, body, meta_json, created_at FROM interview_messages ORDER BY id")
    .all() as unknown as MessageRow[];
  return rows.map(toEntry);
}

export async function listTranscript(): Promise<TranscriptEntry[]> {
  await connection();
  return readTranscript();
}

export function appendMessages(messages: NewMessage[]): void {
  const insert = getDb().prepare("INSERT INTO interview_messages (role, body, meta_json) VALUES (?, ?, ?)");
  for (const message of messages) insert.run(message.role, message.body, JSON.stringify(message.meta));
}

export function getMessage(id: number): TranscriptEntry | null {
  const row = getDb()
    .prepare("SELECT id, role, body, meta_json, created_at FROM interview_messages WHERE id = ?")
    .get(id) as MessageRow | undefined;
  return row ? toEntry(row) : null;
}

export function setMessageMeta(id: number, meta: MessageMeta): void {
  getDb().prepare("UPDATE interview_messages SET meta_json = ? WHERE id = ?").run(JSON.stringify(meta), id);
}

export function clearTranscript(): void {
  getDb().exec("DELETE FROM interview_messages");
}

/** The questions still to ask: open proposals + needs_review skills, ranked by demand in the current job search. */
export async function loadQueue(): Promise<InterviewQuestion[]> {
  const profile = await getProfile();
  if (!profile) return [];
  const [search, groups] = await Promise.all([searchJobs(profile), listOpenProposals()]);
  return buildQueue(groups, profile.skills, offerKeySets(search.gapOffers));
}

function snapshotSkill(key: string): SkillSnapshot {
  const row = getDb()
    .prepare(
      `SELECT name, skill_key, status, source_kind, source_ref, evidence, contribution, updated_at
       FROM profile_skills WHERE skill_key = ?`,
    )
    .get(key) as SkillRow | undefined;
  if (!row) return null;
  return {
    name: row.name,
    key: row.skill_key,
    status: row.status,
    sourceKind: row.source_kind,
    sourceRef: row.source_ref,
    evidence: row.evidence,
    contribution: row.contribution,
    updatedAt: row.updated_at,
  };
}

export type SaveResult = { ok: true; undo: UndoInfo } | { ok: false; error: string };

/** Saves an interview decision on a queued question (proposal → resolveProposal, profile skill → setSkillStatus). */
export function saveDecision(question: InterviewQuestion, decision: InterviewDecision, contribution: string): SaveResult {
  const before = snapshotSkill(question.skillKey);
  if (question.kind === "proposal" && question.proposalId !== null) {
    const result = resolveProposal(question.proposalId, decision, contribution);
    if (!result.ok) return result;
    return { ok: true, undo: { proposalId: question.proposalId, skillKey: question.skillKey, skillName: question.skillName, before } };
  }
  if (!before) return { ok: false, error: `${question.skillName} is no longer in your profile.` };
  setSkillStatus(question.skillKey, decision, contribution);
  return { ok: true, undo: { proposalId: null, skillKey: question.skillKey, skillName: question.skillName, before } };
}

/** Saves a confirmed "keep it current" update. A new skill is stored as source "manual" with the message as evidence. */
export function saveUpdate(update: PendingUpdate): SaveResult {
  const key = skillKey(update.skill);
  if (!key) return { ok: false, error: "That skill name is empty." };
  const before = snapshotSkill(key);
  if (before) {
    setSkillStatus(key, update.status, update.contribution || null);
  } else {
    upsertProfileSkill({
      name: update.skill,
      status: update.status,
      sourceKind: "manual",
      sourceRef: "Skills interview",
      evidence: update.text.slice(0, 200),
      contribution: update.contribution || null,
    });
  }
  return { ok: true, undo: { proposalId: null, skillKey: key, skillName: update.skill, before } };
}

/** Slack between saving a skill and storing the "Saved" message (same request, a few ms apart). */
const SAVE_SLACK_MS = 5_000;

/** True when `updatedAt` is clearly later than the message that recorded the save. Unparseable dates never block. */
export function changedAfter(updatedAt: string, messageAt: string): boolean {
  const updated = Date.parse(updatedAt);
  const saved = Date.parse(messageAt);
  if (Number.isNaN(updated) || Number.isNaN(saved)) return false;
  return updated - saved > SAVE_SLACK_MS;
}

export type UndoResult = { ok: true; skillName: string } | { ok: false; error: string };

/** Restores the state before a save, in one transaction: reopen the proposal, put back (or remove) the skill row. */
export function undoSave(messageId: number): UndoResult {
  const db = getDb();
  const message = getMessage(messageId);
  if (!message || message.meta.type !== "saved") return { ok: false, error: "There is nothing to undo here." };
  if (message.meta.undone) return { ok: false, error: "This save was already undone." };
  const { undo } = message.meta;
  // Undo restores a before-snapshot; if the skill changed after this answer (e.g. on My experience), restoring
  // would silently overwrite that newer decision, so it is refused instead.
  const current = db.prepare("SELECT updated_at FROM profile_skills WHERE skill_key = ?").get(undo.skillKey) as
    | { updated_at: string }
    | undefined;
  if (current && changedAfter(current.updated_at, message.createdAt)) {
    return { ok: false, error: `${undo.skillName} was changed after this answer. Change it on My experience instead.` };
  }

  db.exec("BEGIN");
  try {
    if (undo.proposalId !== null) {
      db.prepare("UPDATE skill_proposals SET state = 'open' WHERE id = ?").run(undo.proposalId);
    }
    if (undo.before === null) {
      db.prepare("DELETE FROM profile_skills WHERE skill_key = ?").run(undo.skillKey);
    } else {
      const b = undo.before;
      db.prepare(
        `INSERT INTO profile_skills (name, skill_key, status, source_kind, source_ref, evidence, contribution, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(skill_key) DO UPDATE SET
           name = excluded.name, status = excluded.status, source_kind = excluded.source_kind,
           source_ref = excluded.source_ref, evidence = excluded.evidence,
           contribution = excluded.contribution, updated_at = excluded.updated_at`,
      ).run(b.name, b.key, b.status, b.sourceKind, b.sourceRef, b.evidence, b.contribution, b.updatedAt);
    }
    setMessageMeta(messageId, { ...message.meta, undone: true });
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return { ok: true, skillName: undo.skillName };
}
