// Results table for /jobs: dark header, company avatar, match score and a warning marker for flagged offers.
import Link from "next/link";
import type { JobMatch } from "@/lib/jobs";
import { familyLabel, formatLocation, formatSalary, visibleFlags } from "@/lib/job-display";
import { AlertCircleIcon } from "@/components/icons";

const TH = "px-4 py-3 text-left text-[13px] font-medium";
const TD = "px-4 py-3 align-top";

export function JobTable({ items }: { items: JobMatch[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-[#1E293B] text-white">
          <tr>
            <th scope="col" className={TH}>
              Job
            </th>
            <th scope="col" className={TH}>
              Role
            </th>
            <th scope="col" className={TH}>
              Location
            </th>
            <th scope="col" className={TH}>
              Salary
            </th>
            <th scope="col" className={TH}>
              Match
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {items.map((job) => {
            const flagged = visibleFlags(job.flags).length > 0;
            const initial = (job.employer ?? job.title).trim().charAt(0).toUpperCase() || "?";
            return (
              <tr key={job.id} className="hover:bg-slate-50">
                <td className={TD}>
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-8 shrink-0 place-items-center rounded bg-blue-50 font-mono text-sm font-semibold text-blue-700"
                    >
                      {initial}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/jobs/${job.id}`}
                        className="font-medium text-slate-900 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        {job.title}
                      </Link>
                      {flagged ? (
                        <span className="ml-2 inline-flex items-center text-amber-700" title="Reality check flag">
                          <AlertCircleIcon size={14} />
                          <span className="sr-only">Reality check flag</span>
                        </span>
                      ) : null}
                      <p className="text-xs text-slate-500">{job.employer ?? "Employer not listed"}</p>
                    </div>
                  </div>
                </td>
                <td className={`${TD} text-slate-600`}>{familyLabel(job.family)}</td>
                <td className={`${TD} text-slate-600`}>{formatLocation(job)}</td>
                <td className={`${TD} font-mono text-slate-700`}>{formatSalary(job.salary_text)}</td>
                <td className={TD}>
                  {job.score === null ? (
                    <span className="text-slate-400" title="Not enough data">
                      —
                    </span>
                  ) : (
                    <span className="font-mono text-lg font-semibold text-blue-700">
                      {job.score}
                      <span className="text-xs font-normal text-slate-500">/100</span>
                    </span>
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
