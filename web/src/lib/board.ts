// Data layer of JobBoard, the MOCK job portal ("JobBoard · demo").
// Offers: public snapshot of profesia.sk (28 Nov 2026), recruiter contacts removed.
// Applications: SIMULATED — stored locally, never sent to a real employer.
//
// Functions used while rendering pages are async and call `connection()` first: SQLite is synchronous,
// and with Cache Components Next.js would otherwise run the query at build time and bake it into HTML.
// Functions used by the API route and Server Actions run per request anyway and stay synchronous.
import { connection } from "next/server";
import type { ApplicationInput } from "./application-input";
import { getDb } from "./db";

export const PAGE_SIZE = 20;

export type OfferListItem = {
  id: string;
  title: string;
  employer: string | null;
  city: string | null;
  location: string | null;
  salary_text: string | null;
  employment_type: string | null;
  date_posted: string | null;
  junior: number;
};

export type Offer = OfferListItem & {
  position_category: string | null;
  source_url: string | null;
  sections: Record<string, string>;
  description_text: string | null; // fallback for company-branded listings without sections
};

export type OfferFilters = { q?: string; city?: string; junior?: boolean; page?: number };

export type Application = {
  id: number;
  offer_id: string;
  offer_title: string;
  employer: string | null;
  candidate_name: string;
  candidate_email: string;
  cv_filename: string | null;
  has_cv_text: number;
  cover_letter: string | null;
  source: "board-form" | "direct-line";
  mode: "review" | "auto" | null;
  match_score: number | null;
  status: string;
  created_at: string;
};

const LIST_COLUMNS = "id, title, employer, city, location, salary_text, employment_type, date_posted, junior";

/** Escape LIKE wildcards so a search for "100%" or "C_" matches literally. */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function offerFilterSql(f: OfferFilters): { where: string; args: (string | number)[] } {
  const parts: string[] = [];
  const args: (string | number)[] = [];
  const q = f.q?.trim();
  if (q) {
    parts.push(
      "(title LIKE ? ESCAPE '\\' OR employer LIKE ? ESCAPE '\\' OR position_category LIKE ? ESCAPE '\\' OR skills_json LIKE ? ESCAPE '\\')",
    );
    args.push(...Array(4).fill(likePattern(q)));
  }
  if (f.city) {
    parts.push("city = ?");
    args.push(f.city);
  }
  if (f.junior) parts.push("junior = 1");
  return { where: parts.length ? `WHERE ${parts.join(" AND ")}` : "", args };
}

export async function listOffers(f: OfferFilters) {
  await connection();
  const db = getDb();
  const { where, args } = offerFilterSql(f);
  const page = Math.max(1, Math.floor(f.page ?? 1));
  const { n: total } = db.prepare(`SELECT COUNT(*) AS n FROM offers ${where}`).get(...args) as { n: number };
  const items = db
    .prepare(`SELECT ${LIST_COLUMNS} FROM offers ${where} ORDER BY date_posted DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...args, PAGE_SIZE, (page - 1) * PAGE_SIZE) as unknown as OfferListItem[];
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function listCities(): Promise<{ city: string; n: number }[]> {
  await connection();
  return getDb()
    .prepare("SELECT city, COUNT(*) AS n FROM offers WHERE city != 'Other' GROUP BY city ORDER BY n DESC")
    .all() as unknown as { city: string; n: number }[];
}

type OfferRow = Omit<Offer, "sections"> & { sections_json: string };

export async function getOffer(id: string): Promise<Offer | null> {
  await connection();
  const row = getDb()
    .prepare(
      `SELECT ${LIST_COLUMNS}, position_category, source_url, sections_json, description_text FROM offers WHERE id = ?`,
    )
    .get(id) as OfferRow | undefined;
  if (!row) return null;
  const { sections_json, ...offer } = row;
  return { ...offer, sections: JSON.parse(sections_json) as Record<string, string> };
}

export function offerExists(id: string): boolean {
  return Boolean(getDb().prepare("SELECT 1 FROM offers WHERE id = ?").get(id));
}

/** Store a SIMULATED application; returns its id. Input must be validated (see application-input.ts). */
export function createApplication(a: ApplicationInput): number {
  const result = getDb()
    .prepare(
      `INSERT INTO board_applications
         (offer_id, candidate_name, candidate_email, cv_filename, cv_mime, cv_blob, cv_text,
          cover_letter, source, mode, match_score)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      a.offerId, a.name, a.email, a.cv?.filename ?? null, a.cv?.mime ?? null, a.cv?.bytes ?? null,
      a.cvText ?? null, a.coverLetter ?? null, a.source, a.mode ?? null, a.matchScore ?? null,
    );
  return Number(result.lastInsertRowid);
}

const APPLICATION_SELECT = `
  SELECT a.id, a.offer_id, o.title AS offer_title, o.employer, a.candidate_name, a.candidate_email,
         a.cv_filename, (a.cv_text IS NOT NULL AND a.cv_text != '') AS has_cv_text, a.cover_letter,
         a.source, a.mode, a.match_score, a.status, a.created_at
  FROM board_applications a JOIN offers o ON o.id = a.offer_id`;

export async function getApplication(id: number): Promise<Application | null> {
  await connection();
  return (getDb().prepare(`${APPLICATION_SELECT} WHERE a.id = ?`).get(id) as Application | undefined) ?? null;
}

export function listApplications(offerId?: string): Application[] {
  const db = getDb();
  const rows = offerId
    ? db.prepare(`${APPLICATION_SELECT} WHERE a.offer_id = ? ORDER BY a.id DESC`).all(offerId)
    : db.prepare(`${APPLICATION_SELECT} ORDER BY a.id DESC LIMIT 200`).all();
  return rows as unknown as Application[];
}
