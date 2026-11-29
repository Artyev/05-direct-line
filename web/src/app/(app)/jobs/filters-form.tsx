// GET form for the /jobs search. The keyword box and sort are always visible; city, work model and minimum match
// sit behind "More filters" (opened automatically when one is active). These filters narrow this view only;
// the saved search itself lives in /preferences.
import { MIN_SCORES, REMOTE_CITY, SORT_LABELS, SORT_ORDER, type JobQuery } from "@/lib/job-filters";
import { WORK_MODE_LABELS } from "@/lib/job-display";
import { WORK_MODES } from "@/lib/profile-input";
import { Button } from "@/components/ui/button";

const FIELD =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-slate-600";

export function FiltersForm({ query, cities }: { query: JobQuery; cities: string[] }) {
  // A city coming from a stale URL stays selectable instead of silently disappearing.
  const cityOptions =
    query.city && query.city !== REMOTE_CITY && !cities.includes(query.city) ? [...cities, query.city] : cities;
  const moreActive = query.city !== null || query.workMode !== null || query.minScore !== null;

  return (
    <form method="get" action="/jobs" className="mb-4">
      {query.family ? <input type="hidden" name="family" value={query.family} /> : null}
      <div className="flex flex-wrap items-end gap-3">
        <label className={`${LABEL} min-w-56 flex-1`}>
          <span className="sr-only">Search jobs</span>
          <input type="search" name="q" defaultValue={query.q ?? ""} placeholder="Search title or company" className={FIELD} />
        </label>
        <label className={`${LABEL} w-44`}>
          <span className="sr-only">Sort by</span>
          <select name="sort" defaultValue={query.sort} className={FIELD} aria-label="Sort by">
            {SORT_ORDER.map((order) => (
              <option key={order} value={order}>
                {SORT_LABELS[order]}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">Search</Button>
      </div>

      <details className="mt-2" open={moreActive}>
        <summary className="cursor-pointer text-sm text-blue-700">More filters</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className={LABEL}>
            City
            <select name="city" defaultValue={query.city ?? ""} className={FIELD}>
              <option value="">Any city</option>
              {cityOptions.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
              <option value={REMOTE_CITY}>Remote</option>
            </select>
          </label>
          <label className={LABEL}>
            Work model
            <select name="workMode" defaultValue={query.workMode ?? ""} className={FIELD}>
              <option value="">Any</option>
              {WORK_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {WORK_MODE_LABELS[mode]}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Minimum match
            <select name="minScore" defaultValue={query.minScore !== null ? String(query.minScore) : ""} className={FIELD}>
              <option value="">Any match</option>
              {MIN_SCORES.map((score) => (
                <option key={score} value={score}>
                  {score} or higher
                </option>
              ))}
            </select>
          </label>
        </div>
      </details>
    </form>
  );
}
