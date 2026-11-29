// Storage for generated resumes: one row per offer (offer_id UNIQUE), the draft kept as JSON.
// Reads used while rendering are async and call connection() first (Cache Components);
// writes are synchronous and are called from Server Actions.
import { connection } from "next/server";
import { getDb } from "./db";
import type { ResumeDraft } from "./resume-draft";
import type { LeftOutProject } from "./resume-relevance";
import { isObject } from "./value";

export type StoredResume = {
  offerId: string;
  draft: ResumeDraft;
  updatedAt: string;
  /** First time this resume was saved — the "generated" timestamp the Hassle Receipt measures from. */
  createdAt: string;
};

type ResumeRow = { offer_id: string; draft_json: string; updated_at: string; created_at: string | null };

/** Drafts stored before relevance tailoring have no leftOutProjects; malformed entries are dropped. */
function parseLeftOut(value: unknown): LeftOutProject[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    isObject(item) && typeof item.name === "string" && typeof item.reason === "string"
      ? [{ name: item.name, reason: item.reason }]
      : [],
  );
}

/** Stored JSON is trusted but never assumed: a malformed row is treated as absent. */
function parseDraft(json: string): ResumeDraft | null {
  try {
    const raw: unknown = JSON.parse(json);
    if (!isObject(raw)) return null;
    if (typeof raw.headline !== "string" || typeof raw.summary !== "string") return null;
    if (!isObject(raw.coverLetter) || typeof raw.coverLetter.text !== "string") return null;
    if (!Array.isArray(raw.projects) || !Array.isArray(raw.skills) || !Array.isArray(raw.removed)) return null;
    return {
      ...(raw as unknown as ResumeDraft),
      leftOutProjects: parseLeftOut(raw.leftOutProjects),
      guidelines: Array.isArray(raw.guidelines)
        ? raw.guidelines.filter((id): id is string => typeof id === "string")
        : undefined,
    };
  } catch {
    return null;
  }
}

function toStored(row: ResumeRow, draft: ResumeDraft): StoredResume {
  return {
    offerId: row.offer_id,
    draft,
    updatedAt: row.updated_at,
    createdAt: row.created_at ?? row.updated_at,
  };
}

export async function getResume(offerId: string): Promise<StoredResume | null> {
  await connection();
  const row = getDb()
    .prepare("SELECT offer_id, draft_json, updated_at, created_at FROM resumes WHERE offer_id = ?")
    .get(offerId) as ResumeRow | undefined;
  if (!row) return null;
  const draft = parseDraft(row.draft_json);
  return draft ? toStored(row, draft) : null;
}

/** Inserts or updates the draft; created_at is written only on the first save. */
export function saveResume(offerId: string, draft: ResumeDraft): void {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO resumes (offer_id, draft_json, updated_at, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(offer_id) DO UPDATE SET draft_json = excluded.draft_json, updated_at = excluded.updated_at`,
    )
    .run(offerId, JSON.stringify(draft), now, now);
}

export async function listResumes(): Promise<StoredResume[]> {
  await connection();
  const rows = getDb()
    .prepare("SELECT offer_id, draft_json, updated_at, created_at FROM resumes ORDER BY updated_at DESC")
    .all() as unknown as ResumeRow[];
  return rows.flatMap((row) => {
    const draft = parseDraft(row.draft_json);
    return draft ? [toStored(row, draft)] : [];
  });
}

