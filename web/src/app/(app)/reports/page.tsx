// /reports — daily search reports. Each report is the e-mail JobMaxxer would send; it is SIMULATED: stored and shown
// here, not sent (no mail server is configured). Reads SQLite → connection() inside the data components.
import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { formatDateTime } from "@/lib/format";
import { listSearchRuns } from "@/lib/search-runs";

function parseId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function Reports({ selectedId }: { selectedId: number | null }) {
  const runs = await listSearchRuns(30);
  if (runs.length === 0) {
    return (
      <EmptyState
        title="No search reports yet"
        description="The daily search writes a report every day at your chosen time. Run it now from Jobs."
        actions={<LinkButton href="/jobs">Go to Jobs</LinkButton>}
      />
    );
  }
  const selected = runs.find((run) => run.id === selectedId) ?? runs[0];
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <nav aria-label="Reports">
        <ul className="space-y-1">
          {runs.map((run) => (
            <li key={run.id}>
              <Link
                href={`/reports?id=${run.id}`}
                aria-current={run.id === selected.id ? "page" : undefined}
                className={`block rounded-md px-3 py-2 text-sm ${
                  run.id === selected.id ? "bg-blue-50 font-medium text-blue-700" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {formatDateTime(run.runAt)}
                <span className="block text-xs text-slate-500">
                  {run.trigger === "schedule" ? "Scheduled" : "Run now"} · {run.total} jobs · {run.movedUp} moved up
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Card as="article">
        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          SIMULATED e-mail — not sent, because no mail server is configured. A real version would e-mail this report.
        </p>
        <dl className="mt-4 grid grid-cols-[4rem_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-slate-500">To</dt>
          <dd className="text-slate-900">{selected.report.to}</dd>
          <dt className="text-slate-500">Subject</dt>
          <dd className="font-medium text-slate-900">{selected.report.subject}</dd>
          <dt className="text-slate-500">Sent</dt>
          <dd className="text-slate-700">{formatDateTime(selected.runAt)}</dd>
        </dl>
        <pre className="mt-4 max-w-[72ch] font-sans text-sm leading-relaxed whitespace-pre-wrap text-slate-800">
          {selected.report.body}
        </pre>
      </Card>
    </div>
  );
}

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const selectedId = parseId((await searchParams).id);
  return (
    <>
      <PageHeader title="Search reports" subtitle="What the daily search found, as the e-mail JobMaxxer writes you." />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading reports…</p>}>
        <Reports selectedId={selectedId} />
      </Suspense>
    </>
  );
}
