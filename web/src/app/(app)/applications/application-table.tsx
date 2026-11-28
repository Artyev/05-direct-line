// Applications table (dark header) and the right-hand detail panel with the status history timeline.
// Server components — receive rows and the selected application, render no data access.
import Link from "next/link";
import type { Application, ApplicationWithEvents } from "@/lib/applications";
import { formatDate, formatDateTime } from "@/lib/format";
import { SimulatedLabel, StatusIcon, statusLabel } from "./status-icon";

function Avatar({ label }: { label: string }) {
  const initial = label.trim().charAt(0).toUpperCase() || "?";
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded bg-blue-50 font-mono text-sm text-blue-700">
      {initial}
    </span>
  );
}

export function ApplicationTable({
  rows,
  selectedId,
  status,
  q,
}: {
  rows: Application[];
  selectedId: number | null;
  status: string;
  q: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-[#1E293B] text-left text-[13px] text-white">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Job</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            <th scope="col" className="px-4 py-3 font-medium">Applied on</th>
            <th scope="col" className="px-4 py-3 font-medium">Last update</th>
            <th scope="col" className="px-4 py-3 font-medium">Mode</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {rows.map((row) => {
            const params = new URLSearchParams();
            params.set("id", String(row.id));
            if (status) params.set("status", status);
            if (q) params.set("q", q);
            const isSelected = row.id === selectedId;
            return (
              <tr key={row.id} className={isSelected ? "bg-blue-50" : "hover:bg-slate-50"}>
                <td className="px-4 py-3">
                  <Link
                    href={`/applications?${params.toString()}`}
                    className="flex items-center gap-3 focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <Avatar label={row.employer ?? row.title} />
                    <span>
                      <span className="block font-medium text-slate-900">{row.title}</span>
                      <span className="block text-xs text-slate-500">{row.employer ?? "Employer not listed"}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <StatusIcon status={row.status} />
                </td>
                <td className="px-4 py-3 font-mono text-slate-700">{formatDate(row.sentAt)}</td>
                <td className="px-4 py-3 text-slate-600">
                  {row.status === "sent" ? "No reply yet" : `Simulated reply · ${formatDate(row.sentAt)}`}
                </td>
                <td className="px-4 py-3 text-slate-700">{row.mode === "auto" ? "Auto" : "Review"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ApplicationPanel({ application }: { application: ApplicationWithEvents }) {
  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-xs text-slate-500">{application.employer ?? "Employer not listed"}</p>
      <h2 className="mt-1 text-lg font-semibold text-slate-900">{application.title}</h2>
      <p className="mt-2 text-sm">
        <StatusIcon status={application.status} />
      </p>

      <h3 className="mt-5 text-xs font-semibold tracking-wide text-slate-500 uppercase">Status history</h3>
      <ol className="mt-2 space-y-3">
        {application.events.map((event) => (
          <li key={event.id} className="border-l-2 border-slate-200 pl-3">
            <p className="text-sm font-medium text-slate-900">
              {event.title} {event.simulated ? <SimulatedLabel /> : null}
            </p>
            <p className="text-xs text-slate-500">{formatDateTime(event.at)}</p>
            {event.body ? <p className="mt-1 text-sm text-slate-700">{event.body}</p> : null}
            {event.status ? <p className="mt-1 text-xs text-slate-500">Status: {statusLabel(event.status)}</p> : null}
          </li>
        ))}
      </ol>

      <div className="mt-5 flex flex-col gap-2 text-sm">
        <Link
          href={`/resume?offer=${encodeURIComponent(application.offerId)}`}
          className="text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          View resume
        </Link>
        {application.boardApplicationId !== null ? (
          <Link
            href={`/board/applications/${application.boardApplicationId}`}
            className="text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Open in JobBoard
          </Link>
        ) : null}
      </div>
    </aside>
  );
}

