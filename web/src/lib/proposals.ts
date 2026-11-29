// Storage for imports and skill proposals (the "what was found vs what you did" split).
// Writes are synchronous and called from Server Actions; reads used while rendering are async
// and call connection() first (Cache Components).
import { connection } from "next/server";
import type { DatabaseSync } from "node:sqlite";
import { getDb } from "./db";
import type { SkillStatus, SourceKind } from "./matching";
import { upsertProfileSkill } from "./profile";
import { skillKey } from "./skills";

export type Actor = "user" | "ai" | "unclear";
export type ProposalState = "open" | "accepted" | "dismissed";

export type NewProposal = {
  skill: string;
  evidence: string;
  actor: Actor;
  question: string;
};

export type ImportRecord = {
  id: number;
  sourceKind: SourceKind;
  sourceRef: string;
  status: "ok" | "failed";
  message: string | null;
  skillsFound: number;
  createdAt: string;
};

export type Proposal = {
  id: number;
  importId: number;
  skillName: string;
  skillKey: string;
  sourceKind: SourceKind;
  sourceRef: string | null;
  evidence: string;
  actor: Actor;
  question: string;
  state: ProposalState;
  createdAt: string;
};

export type ProposalGroup = { import: ImportRecord; proposals: Proposal[] };

type ImportRow = {
  id: number;
  source_kind: string;
  source_ref: string;
  status: string;
  message: string | null;
  skills_found: number;
  created_at: string;
};

type ProposalRow = {
  id: number;
  import_id: number;
  skill_name: string;
  skill_key: string;
  source_kind: string;
  source_ref: string | null;
  evidence: string;
  actor: string;
  question: string;
  state: string;
  created_at: string;
};

const SOURCE_KIND_SET: readonly SourceKind[] = ["cv", "git", "claude_code", "codex", "manual"];

const asSourceKind = (value: string): SourceKind =>
  SOURCE_KIND_SET.includes(value as SourceKind) ? (value as SourceKind) : "manual";

const asActor = (value: string): Actor => (value === "user" || value === "ai" ? value : "unclear");

const asState = (value: string): ProposalState =>
  value === "accepted" || value === "dismissed" ? value : "open";

const toImport = (row: ImportRow): ImportRecord => ({
  id: row.id,
  sourceKind: asSourceKind(row.source_kind),
  sourceRef: row.source_ref,
  status: row.status === "failed" ? "failed" : "ok",
  message: row.message,
  skillsFound: row.skills_found,
  createdAt: row.created_at,
});

const toProposal = (row: ProposalRow): Proposal => ({
  id: row.id,
  importId: row.import_id,
  skillName: row.skill_name,
  skillKey: row.skill_key,
  sourceKind: asSourceKind(row.source_kind),
  sourceRef: row.source_ref,
  evidence: row.evidence,
  actor: asActor(row.actor),
  question: row.question,
  state: asState(row.state),
  createdAt: row.created_at,
});

export function createImport(input: {
  sourceKind: SourceKind;
  sourceRef: string;
  status: "ok" | "failed";
  message?: string | null;
  skillsFound?: number;
}): number {
  const result = getDb()
    .prepare(
      `INSERT INTO imports (source_kind, source_ref, status, message, skills_found)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(input.sourceKind, input.sourceRef, input.status, input.message ?? null, input.skillsFound ?? 0);
  return Number(result.lastInsertRowid);
}

/**
 * Which new proposals to store: one per skill, none for a skill that is already verified or already waiting
 * for a decision (re-importing the same repository must not ask the same question twice). Pure.
 */
export function proposalsToStore(list: NewProposal[], skipKeys: Set<string>): { proposal: NewProposal; key: string }[] {
  const seen = new Set(skipKeys);
  const result: { proposal: NewProposal; key: string }[] = [];
  for (const proposal of list) {
    const key = skillKey(proposal.skill);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({ proposal, key });
  }
  return result;
}

/** Inserts proposals (see proposalsToStore for what is skipped). Returns how many were stored. */
export function addProposals(importId: number, list: NewProposal[]): number {
  const db = getDb();
  const skipRows = db
    .prepare(
      `SELECT skill_key FROM profile_skills WHERE status = 'verified'
       UNION SELECT skill_key FROM skill_proposals WHERE state = 'open'`,
    )
    .all() as unknown as { skill_key: string }[];
  const skip = new Set(skipRows.map((row) => row.skill_key));

  const insert = db.prepare(
    `INSERT INTO skill_proposals (import_id, skill_name, skill_key, source_kind, source_ref, evidence, actor, question)
     SELECT ?, ?, ?, source_kind, source_ref, ?, ?, ?
     FROM imports WHERE id = ?`,
  );

  let stored = 0;
  db.exec("BEGIN");
  try {
    for (const { proposal, key } of proposalsToStore(list, skip)) {
      const result = insert.run(
        importId,
        proposal.skill.trim(),
        key,
        proposal.evidence,
        proposal.actor,
        proposal.question,
        importId,
      );
      if (Number(result.changes) > 0) stored += 1;
    }
    db.prepare("UPDATE imports SET skills_found = ? WHERE id = ?").run(stored, importId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return stored;
}

function readGroups(db: DatabaseSync): ProposalGroup[] {
  const rows = db
    .prepare(
      `SELECT id, import_id, skill_name, skill_key, source_kind, source_ref, evidence, actor, question, state, created_at
       FROM skill_proposals WHERE state = 'open' ORDER BY import_id DESC, id ASC`,
    )
    .all() as unknown as ProposalRow[];
  if (rows.length === 0) return [];

  const importIds = [...new Set(rows.map((row) => row.import_id))];
  const placeholders = importIds.map(() => "?").join(",");
  const importRows = db
    .prepare(
      `SELECT id, source_kind, source_ref, status, message, skills_found, created_at
       FROM imports WHERE id IN (${placeholders})`,
    )
    .all(...importIds) as unknown as ImportRow[];
  const importsById = new Map(importRows.map((row) => [row.id, toImport(row)]));

  const groups = new Map<number, ProposalGroup>();
  for (const row of rows) {
    const record = importsById.get(row.import_id);
    if (!record) continue;
    const group = groups.get(row.import_id) ?? { import: record, proposals: [] };
    group.proposals.push(toProposal(row));
    groups.set(row.import_id, group);
  }
  return [...groups.values()];
}

export async function listOpenProposals(): Promise<ProposalGroup[]> {
  await connection();
  return readGroups(getDb());
}

/** True when an open import proposal mentions this skill key (used by the skill-gaps page). */
export async function hasOpenProposal(key: string): Promise<boolean> {
  await connection();
  const row = getDb()
    .prepare("SELECT 1 AS hit FROM skill_proposals WHERE state = 'open' AND skill_key = ? LIMIT 1")
    .get(key) as { hit: number } | undefined;
  return row !== undefined;
}

export async function listImports(): Promise<ImportRecord[]> {
  await connection();
  const rows = getDb()
    .prepare(
      `SELECT id, source_kind, source_ref, status, message, skills_found, created_at
       FROM imports ORDER BY id DESC LIMIT 50`,
    )
    .all() as unknown as ImportRow[];
  return rows.map(toImport);
}

export type Decision = "verified" | "partial" | "no_experience" | "dismiss";

export type ResolveResult = { ok: true } | { ok: false; error: string };

/** Applies a decision to one proposal. Non-dismiss decisions upsert the profile skill in the same transaction. */
export function resolveProposal(id: number, decision: Decision, contribution?: string): ResolveResult {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, import_id, skill_name, skill_key, source_kind, source_ref, evidence, actor, question, state, created_at
       FROM skill_proposals WHERE id = ?`,
    )
    .get(id) as ProposalRow | undefined;
  if (!row) return { ok: false, error: "This suggestion no longer exists." };
  if (row.state !== "open") return { ok: false, error: "This suggestion was already decided." };

  const trimmed = contribution?.trim() ?? "";
  if (decision !== "dismiss" && trimmed.length < 3) {
    return { ok: false, error: "Describe what you contributed in 3-300 characters." };
  }
  if (trimmed.length > 300) {
    return { ok: false, error: "Contribution is too long (max 300 characters)." };
  }

  const proposal = toProposal(row);
  db.exec("BEGIN");
  try {
    if (decision === "dismiss") {
      db.prepare("UPDATE skill_proposals SET state = 'dismissed' WHERE id = ?").run(id);
    } else {
      const status: SkillStatus = decision;
      upsertProfileSkill({
        name: proposal.skillName,
        status,
        sourceKind: proposal.sourceKind,
        sourceRef: proposal.sourceRef,
        evidence: proposal.evidence,
        contribution: trimmed,
      });
      db.prepare("UPDATE skill_proposals SET state = 'accepted' WHERE id = ?").run(id);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return { ok: true };
}

/** Count shown in the sidebar: open proposals + skills waiting for review. */
export async function countToReview(): Promise<number> {
  await connection();
  const db = getDb();
  const proposals = db
    .prepare("SELECT COUNT(*) AS n FROM skill_proposals WHERE state = 'open'")
    .get() as { n: number };
  const skills = db
    .prepare("SELECT COUNT(*) AS n FROM profile_skills WHERE status = 'needs_review'")
    .get() as { n: number };
  return Number(proposals.n) + Number(skills.n);
}
