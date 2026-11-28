// Storage for generated resumes: one row per offer (offer_id UNIQUE), the draft kept as JSON.
// Reads used while rendering are async and call connection() first (Cache Components);
// writes are synchronous and are called from Server Actions.
import { connection } from "next/server";
import { getDb } from "./db";
import type { ResumeDraft } from "./resume-draft";

export type StoredResume = { offerId: string; draft: ResumeDraft; updatedAt: string };

type ResumeRow = { offer_id: string; draft_json: string; updated_at: string };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Stored JSON is trusted but never assumed: a malformed row is treated as absent. */
function parseDraft(json: string): ResumeDraft | null {
  try {
    const raw: unknown = JSON.parse(json);
    if (!isObject(raw)) return null;
    if (typeof raw.headline !== "string" || typeof raw.summary !== "string") return null;
    if (!isObject(raw.coverLetter) || typeof raw.coverLetter.text !== "string") return null;
    if (!Array.isArray(raw.projects) || !Array.isArray(raw.skills) || !Array.isArray(raw.removed)) return null;
    return raw as unknown as ResumeDraft;
  } catch {
    return null;
  }
}

export async function getResume(offerId: string): Promise<StoredResume | null> {
  await connection();
  const row = getDb()
    .prepare("SELECT offer_id, draft_json, updated_at FROM resumes WHERE offer_id = ?")
    .get(offerId) as ResumeRow | undefined;
  if (!row) return null;
  const draft = parseDraft(row.draft_json);
  return draft ? { offerId: row.offer_id, draft, updatedAt: row.updated_at } : null;
}

export function saveResume(offerId: string, draft: ResumeDraft): void {
  getDb()
    .prepare(
      `INSERT INTO resumes (offer_id, draft_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(offer_id) DO UPDATE SET draft_json = excluded.draft_json, updated_at = excluded.updated_at`,
    )
    .run(offerId, JSON.stringify(draft), new Date().toISOString());
}

export async function listResumes(): Promise<StoredResume[]> {
  await connection();
  const rows = getDb()
    .prepare("SELECT offer_id, draft_json, updated_at FROM resumes ORDER BY updated_at DESC")
    .all() as unknown as ResumeRow[];
  return rows.flatMap((row) => {
    const draft = parseDraft(row.draft_json);
    return draft ? [{ offerId: row.offer_id, draft, updatedAt: row.updated_at }] : [];
  });
}
