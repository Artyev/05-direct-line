// Blue callout: the single skill that would raise the average match score the most (estimated by gaps.ts).
import Link from "next/link";
import type { SkillGap } from "@/lib/gaps";
import { buttonClassName } from "@/components/ui/button";

export function TopGapCallout({
  gap,
  total,
  exploreHref,
}: {
  gap: SkillGap;
  total: number;
  exploreHref: string | null;
}) {
  return (
    <section aria-labelledby="top-gap" className="mb-6 rounded-xl border border-blue-200 bg-[#EEF3FE] p-5">
      <h2 id="top-gap" className="text-base font-semibold text-slate-900">
        {gap.name} could raise your average score by {gap.avgScoreGain} points
      </h2>
      <p className="mt-1 text-sm text-slate-700">
        {gap.demand} of {total} jobs mention {gap.name}. It is the only missing must-have for{" "}
        {gap.newFullMatches} of them.
      </p>
      <p className="mt-1 text-xs text-slate-500">Estimated from the current result — not a promise.</p>
      {exploreHref ? (
        <Link href={exploreHref} className={buttonClassName("secondary", "mt-3")}>
          Explore skill
        </Link>
      ) : null}
    </section>
  );
}
