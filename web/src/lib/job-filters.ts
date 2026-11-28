// `/jobs` URL state: parsing and validating search params, building hrefs, pagination maths.
// Pure module (no React, no database) — unit-tested in job-filters.test.ts.
import { FAMILY_LABELS } from "./families";
import type { WorkMode } from "./profile";
import { WORK_MODES, type Family } from "./profile-input";

export const PAGE_SIZE = 20;
export const MIN_SCORES = [50, 70, 85] as const;
/** The city select offers "Remote" as a pseudo-city; it maps to the remote work model. */
export const REMOTE_CITY = "Remote";

export type SortOrder = "match" | "newest";
export const SORT_ORDER: readonly SortOrder[] = ["match", "newest"];
export const SORT_LABELS: Record<SortOrder, string> = {
  match: "Highest match",
  newest: "Newest",
};

export type JobQuery = {
  q: string | null;
  city: string | null;
  workMode: WorkMode | null;
  minScore: number | null;
  sort: SortOrder;
  family: Family | null;
  page: number;
};

/** Shape of Next's awaited `searchParams`. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

export type PageInfo = { page: number; pageCount: number; start: number; end: number; offset: number };

const MAX_TEXT_LENGTH = 80;

export function isWorkMode(value: string | null): value is WorkMode {
  return value !== null && (WORK_MODES as readonly string[]).includes(value);
}

export function isFamily(value: string | null): value is Family {
  return value !== null && Object.prototype.hasOwnProperty.call(FAMILY_LABELS, value);
}

function firstValue(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function positiveInt(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

/** Unknown or malformed values are ignored (fall back to "no filter"), never rejected with an error. */
export function parseJobQuery(params: RawSearchParams): JobQuery {
  const q = firstValue(params.q);
  const city = firstValue(params.city);
  const workMode = firstValue(params.workMode);
  const minScore = positiveInt(firstValue(params.minScore));
  const family = firstValue(params.family);
  const sort = firstValue(params.sort);

  return {
    q: q ? q.slice(0, MAX_TEXT_LENGTH) : null,
    city: city ? city.slice(0, MAX_TEXT_LENGTH) : null,
    workMode: isWorkMode(workMode) ? workMode : null,
    minScore: minScore !== null && (MIN_SCORES as readonly number[]).includes(minScore) ? minScore : null,
    sort: sort === "newest" ? "newest" : "match",
    family: isFamily(family) ? family : null,
    page: positiveInt(firstValue(params.page)) ?? 1,
  };
}

export function hasActiveFilters(query: JobQuery): boolean {
  return (
    query.q !== null ||
    query.city !== null ||
    query.workMode !== null ||
    query.minScore !== null ||
    query.family !== null
  );
}

/** "Remote" chosen in the city select becomes a work-model filter; everything else passes through. */
export function resolveLocationFilter(query: JobQuery): { city: string | null; workMode: WorkMode | null } {
  if (query.city === REMOTE_CITY) return { city: null, workMode: "remote" };
  return { city: query.city, workMode: query.workMode };
}

/** Builds a `/jobs` href from the current query plus overrides (pass `null` to clear a filter). */
export function buildJobsHref(query: JobQuery, overrides: Partial<JobQuery> = {}): string {
  const merged: JobQuery = { ...query, ...overrides };
  const params = new URLSearchParams();
  if (merged.q) params.set("q", merged.q);
  if (merged.family) params.set("family", merged.family);
  if (merged.city) params.set("city", merged.city);
  if (merged.workMode) params.set("workMode", merged.workMode);
  if (merged.minScore !== null) params.set("minScore", String(merged.minScore));
  if (merged.sort !== "match") params.set("sort", merged.sort);
  if (merged.page > 1) params.set("page", String(merged.page));
  const search = params.toString();
  return search ? `/jobs?${search}` : "/jobs";
}

/** Clamps the requested page into range and returns the window shown in "Showing X–Y of N". */
export function paginate(total: number, page: number): PageInfo {
  const safeTotal = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  const pageCount = Math.max(1, Math.ceil(safeTotal / PAGE_SIZE));
  const requested = Number.isFinite(page) ? Math.floor(page) : 1;
  const current = Math.min(Math.max(requested, 1), pageCount);
  const offset = (current - 1) * PAGE_SIZE;
  return {
    page: current,
    pageCount,
    start: safeTotal === 0 ? 0 : offset + 1,
    end: Math.min(offset + PAGE_SIZE, safeTotal),
    offset,
  };
}
