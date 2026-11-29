// Compact list of earlier weeks' goals with their final status.
import { formatDate } from "@/lib/format";
import { KIND_LABELS, type StoredGoal } from "@/lib/weekly-goals";

const STATUS_LABELS = { suggested: "Not started", accepted: "Accepted", done: "Done", skipped: "Skipped" } as const;

export function PastGoals({ items }: { items: StoredGoal[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="past-goals" className="mt-10">
      <h2 id="past-goals" className="text-sm font-semibold text-slate-900">
        Past weeks
      </h2>
      <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white text-sm">
        {items.map((item) => (
          <li key={item.goal.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
            <span className="text-slate-500">Week of {formatDate(item.weekStart)}</span>
            <span className="min-w-0 flex-1 text-slate-900">
              <span className="font-mono text-xs text-slate-500 uppercase">{KIND_LABELS[item.goal.kind]}</span>{" "}
              {item.goal.title}
            </span>
            <span className="font-medium text-slate-700">{STATUS_LABELS[item.status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
