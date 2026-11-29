// Applications table (dark header). Server component — receives rows, renders no data access.
// The right-hand detail panel lives in application-panel.tsx.
import Link from "next/link";
import type { Application } from "@/lib/applications";
import { formatDate } from "@/lib/format";
import { StatusIcon } from "./status-icon";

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
