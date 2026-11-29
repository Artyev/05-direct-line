// Results table for /jobs: job + employer, location, salary and match. A warning marker shows reality-check flags,
// an "Applied" chip shows jobs that already have an application. Salary and location hide on narrow screens.
import Link from "next/link";
import type { JobMatch } from "@/lib/jobs";
import { formatLocation, formatSalary, visibleFlags } from "@/lib/job-display";
import { AlertCircleIcon } from "@/components/icons";

const TH = "px-4 py-3 text-left text-[13px] font-medium";
const TD = "px-4 py-3 align-top";

export function JobTable({ items, appliedIds }: { items: JobMatch[]; appliedIds: Set<string> }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-[#1E293B] text-white">
          <tr>
            <th scope="col" className={TH}>
              Job
            </th>
            <th scope="col" className={`${TH} hidden sm:table-cell`}>
              Location
            </th>
            <th scope="col" className={`${TH} hidden md:table-cell`}>
              Salary
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Match
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {items.map((job) => {
            const flagged = visibleFlags(job.flags).length > 0;
            return (
              <tr key={job.id} className="relative hover:bg-slate-50">
                <td className={TD}>
                  {/* The whole row is clickable: the title link stretches over it. */}
                  <Link
                    href={`/jobs/${job.id}`}
                    className="font-medium text-slate-900 after:absolute after:inset-0 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    {job.title}
                  </Link>
                  {flagged ? (
                    <span className="relative z-10 ml-2 inline-flex items-center align-middle text-amber-700" title="Reality check: see the job page">
                      <AlertCircleIcon size={14} />
                      <span className="sr-only">Reality check flag</span>
                    </span>
                  ) : null}
                  {appliedIds.has(job.id) ? (
                    <span className="ml-2 rounded-full bg-green-50 px-2 py-0.5 align-middle text-xs font-medium text-green-700">
                      Applied
                    </span>
                  ) : null}
                  <p className="text-xs text-slate-500">
                    {job.employer ?? "Employer not listed"}
                    <span className="sm:hidden"> · {formatLocation(job)}</span>
                  </p>
                </td>
                <td className={`${TD} hidden text-slate-600 sm:table-cell`}>{formatLocation(job)}</td>
                <td className={`${TD} hidden text-slate-700 md:table-cell`}>{formatSalary(job.salary_text)}</td>
                <td className={`${TD} text-right`}>
                  {job.score === null ? (
                    <span className="text-xs text-slate-500" title="The offer lists too few requirements to score">
                      No score
                    </span>
                  ) : (
                    <span className="text-lg font-semibold tabular-nums text-blue-700">{job.score}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
