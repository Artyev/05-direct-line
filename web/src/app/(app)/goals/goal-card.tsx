// One weekly goal: kind label, title, why, steps, estimate, how completion is proven, and the status buttons.
// "Done" never verifies a skill by itself — the card then points to the two ways to prove it.
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { KIND_LABELS, type StoredGoal } from "@/lib/weekly-goals";
import { GoalActions } from "./goal-actions";

const STATUS_LABELS = { suggested: "Suggested", accepted: "Accepted", done: "Done", skipped: "Skipped" } as const;

const STATUS_STYLES = {
  suggested: "text-slate-600",
  accepted: "text-blue-700",
  done: "text-green-700",
  skipped: "text-slate-500",
} as const;

export function GoalCard({ item }: { item: StoredGoal }) {
  const { goal, status } = item;
  return (
    <Card as="article" className={`flex flex-col gap-4 ${status === "skipped" ? "opacity-70" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-xs font-medium tracking-wide text-blue-700 uppercase">{KIND_LABELS[goal.kind]}</p>
        <span className={`text-xs font-medium ${STATUS_STYLES[status]}`}>{STATUS_LABELS[status]}</span>
      </div>
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{goal.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{goal.why}</p>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-800">
        {goal.steps.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
      <dl className="grid gap-2 text-sm">
        <div>
          <dt className="text-xs font-medium text-slate-500">Estimate</dt>
          <dd className="font-mono text-slate-900">{goal.estimate}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">How it is verified</dt>
          <dd className="text-slate-700">{goal.verify}</dd>
        </div>
      </dl>
      {status === "done" ? (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">
          <p className="font-medium">Great — now prove it: re-import the repository or answer the skills interview.</p>
          <p className="mt-1 flex flex-wrap gap-3">
            <Link href="/onboarding/import/git" className="text-blue-700 underline">
              Re-import the repository
            </Link>
            <Link href="/experience" className="text-blue-700 underline">
              Answer the skills interview
            </Link>
          </p>
        </div>
      ) : null}
      <div className="mt-auto">
        <GoalActions id={goal.id} status={status} />
      </div>
    </Card>
  );
}
