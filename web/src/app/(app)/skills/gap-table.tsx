// "Skills to build" table: the top gaps with demand, unlocked full matches and average score gain.
// Blurbs come from the curated guide only — the AI fallback is never called for the whole table.
import Link from "next/link";
import type { SkillGap } from "@/lib/gaps";
import { buildGapHref, type GapQuery } from "@/lib/gap-filters";
import { guideFor } from "@/lib/skill-guide";
import { StatusBadge } from "@/components/ui/status-badge";

const TABLE_LIMIT = 15;

export function GapTable({ gaps, total, query }: { gaps: SkillGap[]; total: number; query: GapQuery }) {
  const rows = gaps.slice(0, TABLE_LIMIT);
  // The column only earns its place when learning one skill would complete at least one job.
  const showFullMatches = rows.some((gap) => gap.newFullMatches > 0);

  return (
    <section aria-labelledby="skills-to-build">
      <h2 id="skills-to-build" className="mb-3 text-lg font-semibold text-slate-900">
        Skills to build
      </h2>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full border-collapse bg-white text-left text-sm">
          <thead>
            <tr className="bg-[#1E293B] text-[13px] text-white">
              <th scope="col" className="px-4 py-3 font-medium">
                Skill
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Demand
              </th>
              {showFullMatches ? (
                <th scope="col" className="px-4 py-3 font-medium">
                  Completes
                </th>
              ) : null}
              <th scope="col" className="px-4 py-3 font-medium">
                Avg. match gain
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Current status
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((gap) => (
              <tr key={gap.key} className="border-t border-slate-200 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link
                    href={buildGapHref(query, { skill: gap.key })}
                    aria-current={query.skill === gap.key ? "true" : undefined}
                    className="font-medium text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    {gap.name}
                  </Link>
                  {guideFor(gap.key) ? <p className="mt-0.5 text-xs text-slate-500">{guideFor(gap.key)?.blurb}</p> : null}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums text-slate-900">
                  {gap.demand} of {total} jobs
                </td>
                {showFullMatches ? (
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-slate-900">
                    {gap.newFullMatches > 0 ? `${gap.newFullMatches} ${gap.newFullMatches === 1 ? "job" : "jobs"}` : ""}
                  </td>
                ) : null}
                <td className="px-4 py-3 tabular-nums text-blue-700">+{Math.round(gap.avgScoreGain)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={gap.currentStatus} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        Showing {rows.length} of {gaps.length} skills. Gains are estimated from the current jobs.
        {showFullMatches ? " “Completes” = jobs where this is the only missing must-have." : ""}
      </p>
    </section>
  );
}
