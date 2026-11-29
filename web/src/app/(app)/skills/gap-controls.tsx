"use client";

// Role and sort filters for /skills. One GET form (the URL is the state); choosing an option submits it,
// and the "Apply" button stays for keyboard users and browsers without JavaScript.
import { FAMILY_LABELS } from "@/lib/families";
import { GAP_SORTS, type GapQuery, type GapSort } from "@/lib/gap-filters";
import type { Family } from "@/lib/profile-input";

const SORT_LABELS: Record<GapSort, string> = {
  impact: "Impact",
  demand: "Demand",
  gain: "Avg. match gain",
};

const SELECT_CLASS =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

export function GapControls({ query, families }: { query: GapQuery; families: Family[] }) {
  const submit = (event: React.ChangeEvent<HTMLSelectElement>) => event.currentTarget.form?.requestSubmit();
  return (
    <form method="get" action="/skills" className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="family" className="mb-1 block text-xs font-medium text-slate-600">
          Role
        </label>
        <select id="family" name="family" defaultValue={query.family ?? ""} onChange={submit} className={SELECT_CLASS}>
          <option value="">All roles</option>
          {families.map((family) => (
            <option key={family} value={family}>
              {FAMILY_LABELS[family]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="sort" className="mb-1 block text-xs font-medium text-slate-600">
          Sort by
        </label>
        <select id="sort" name="sort" defaultValue={query.sort} onChange={submit} className={SELECT_CLASS}>
          {GAP_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {SORT_LABELS[sort]}
            </option>
          ))}
        </select>
      </div>
      {query.skill ? <input type="hidden" name="skill" value={query.skill} /> : null}
      <button type="submit" className="sr-only focus:not-sr-only focus:rounded-md focus:border focus:border-slate-300 focus:px-3 focus:py-2 focus:text-sm">
        Apply
      </button>
    </form>
  );
}
