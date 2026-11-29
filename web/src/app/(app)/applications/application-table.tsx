// Applications table: job, status, applied date. The whole row opens the detail panel (application-panel.tsx).
// Server component — receives rows, renders no data access.
import Link from "next/link";
import type { Application } from "@/lib/applications";
import { formatDate, formatShortDate } from "@/lib/format";
import { StatusIcon } from "./status-icon";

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
            <th scope="col" className="px-4 py-3 text-right font-medium">Applied</th>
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
              <tr key={row.id} className={`relative ${isSelected ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                <td className="px-4 py-3">
                  <Link
                    href={`/applications?${params.toString()}`}
                    aria-current={isSelected ? "true" : undefined}
                    className="block font-medium text-slate-900 after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    {row.title}
                  </Link>
                  <span className="block text-xs text-slate-500">
                    {row.employer ?? "Employer not listed"}
                    {row.mode === "auto" ? " · sent automatically" : ""}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <StatusIcon status={row.status} />
                </td>
                <td className="relative z-10 px-4 py-3 text-right whitespace-nowrap text-slate-700" title={formatDate(row.sentAt)}>
                  {formatShortDate(row.sentAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
