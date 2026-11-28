// GET form for the /jobs filters. Server-rendered, no client state: submitting reloads /jobs with query params.
import { MIN_SCORES, REMOTE_CITY, SORT_LABELS, SORT_ORDER, type JobQuery } from "@/lib/job-filters";
import { WORK_MODE_LABELS } from "@/lib/job-display";
import { WORK_MODES } from "@/lib/profile-input";
import { Button, LinkButton } from "@/components/ui/button";

const FIELD =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-slate-600";

export function FiltersForm({ query, cities }: { query: JobQuery; cities: string[] }) {
  // A city coming from a stale URL stays selectable instead of silently disappearing.
  const cityOptions =
    query.city && query.city !== REMOTE_CITY && !cities.includes(query.city)
      ? [...cities, query.city]
      : cities;

  return (
    <form
      method="get"
      action="/jobs"
      className="mb-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
    >
      {query.family ? <input type="hidden" name="family" value={query.family} /> : null}

      <label className={LABEL}>
        Search
        <input
          type="search"
          name="q"
          defaultValue={query.q ?? ""}
          placeholder="Title or company"
          className={FIELD}
        />
      </label>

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
        Min match
        <select
          name="minScore"
          defaultValue={query.minScore !== null ? String(query.minScore) : ""}
          className={FIELD}
        >
          <option value="">Any score</option>
          {MIN_SCORES.map((score) => (
            <option key={score} value={score}>
              {score}+
            </option>
          ))}
        </select>
      </label>

      <label className={LABEL}>
        Sort by
        <select name="sort" defaultValue={query.sort} className={FIELD}>
          {SORT_ORDER.map((order) => (
            <option key={order} value={order}>
              {SORT_LABELS[order]}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-end gap-2">
        <Button type="submit">Apply filters</Button>
        <LinkButton href="/jobs" variant="secondary">
          Reset
        </LinkButton>
      </div>
    </form>
  );
}
