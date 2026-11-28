// GET forms for the role and sort filters — the URL is the state, so no JavaScript is needed.
import { Button } from "@/components/ui/button";
import { FAMILY_LABELS } from "@/lib/families";
import { GAP_SORTS, type GapQuery, type GapSort } from "@/lib/gap-filters";
import type { Family } from "@/lib/profile-input";

const SORT_LABELS: Record<GapSort, string> = {
  impact: "Impact",
  demand: "Demand",
  gain: "Avg. score gain",
};

const SELECT_CLASS =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

export function GapControls({ query, families }: { query: GapQuery; families: Family[] }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <form method="get" action="/skills" className="flex items-end gap-2">
        <div>
          <label htmlFor="family" className="mb-1 block text-xs font-medium text-slate-600">
            Role
          </label>
          <select id="family" name="family" defaultValue={query.family ?? ""} className={SELECT_CLASS}>
            <option value="">All roles</option>
            {families.map((family) => (
              <option key={family} value={family}>
                {FAMILY_LABELS[family]}
              </option>
            ))}
          </select>
        </div>
        {query.sort !== "impact" ? <input type="hidden" name="sort" value={query.sort} /> : null}
        <Button type="submit" variant="secondary">
          Show
        </Button>
      </form>

      <form method="get" action="/skills" className="flex items-end gap-2">
        <div>
          <label htmlFor="sort" className="mb-1 block text-xs font-medium text-slate-600">
            Sort by
          </label>
          <select id="sort" name="sort" defaultValue={query.sort} className={SELECT_CLASS}>
            {GAP_SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {SORT_LABELS[sort]}
              </option>
            ))}
          </select>
        </div>
        {query.family ? <input type="hidden" name="family" value={query.family} /> : null}
        {query.skill ? <input type="hidden" name="skill" value={query.skill} /> : null}
        <Button type="submit" variant="secondary">
          Sort
        </Button>
      </form>
    </div>
  );
}
