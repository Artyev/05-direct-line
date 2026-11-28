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
              <th scope="col" className="px-4 py-3 font-medium">
                New full matches
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Avg. score gain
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
                  <p className="mt-0.5 text-xs text-slate-500">{guideFor(gap.key)?.blurb ?? "—"}</p>
                </td>
                <td className="px-4 py-3 font-mono text-slate-900">
                  {gap.demand} / {total}
                </td>
                <td className="px-4 py-3 font-mono text-slate-900">+{gap.newFullMatches}</td>
                <td className="px-4 py-3 font-mono text-blue-700">+{gap.avgScoreGain}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={gap.currentStatus} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        Showing {rows.length} of {gaps.length} skills
      </p>
    </section>
  );
}
