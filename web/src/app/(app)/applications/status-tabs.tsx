// Status tabs with counts on /applications. Plain links (?status=) so the page stays a server component.
import Link from "next/link";
import type { ApplicationCounts, ApplicationStatus } from "@/lib/applications";

const TABS: { key: "all" | ApplicationStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "sent", label: "Awaiting reply" },
  { key: "interview", label: "Interview" },
  { key: "rejected", label: "Rejected" },
  { key: "offer", label: "Offers" },
];

export function StatusTabs({
  counts,
  active,
  q,
}: {
  counts: ApplicationCounts;
  active: "all" | ApplicationStatus;
  q: string;
}) {
  return (
    <div>
      <nav aria-label="Filter applications by status" className="flex flex-wrap gap-1">
        {TABS.map((tab) => {
          const params = new URLSearchParams();
          if (tab.key !== "all") params.set("status", tab.key);
          if (q) params.set("q", q);
          const href = params.toString() ? `/applications?${params.toString()}` : "/applications";
          const isActive = tab.key === active;
          return (
            <Link
              key={tab.key}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive ? "bg-blue-50 font-medium text-blue-700" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab.label} <span className="font-mono text-xs text-slate-500">{counts[tab.key]}</span>
            </Link>
          );
        })}
      </nav>
      <p className="mt-1 px-3 text-xs text-slate-500">
        Interview, rejection and offer statuses come from SIMULATED employer replies; no real employer is contacted.
      </p>
    </div>
  );
}
