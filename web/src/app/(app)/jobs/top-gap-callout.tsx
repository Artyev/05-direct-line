// One-line tip: the single skill that would raise the average match the most (estimated by gaps.ts).
import Link from "next/link";
import type { SkillGap } from "@/lib/gaps";

export function TopGapCallout({ gap, total }: { gap: SkillGap; total: number }) {
  return (
    <p className="mb-4 text-sm text-slate-600">
      <span className="font-medium text-slate-900">Tip:</span> {gap.name} appears in {gap.demand} of {total} jobs and
      could raise your average match by about {Math.round(gap.avgScoreGain)} points (estimated).{" "}
      <Link href={`/skills?skill=${encodeURIComponent(gap.key)}`} className="text-blue-700 underline underline-offset-2">
        See skill gaps
      </Link>
    </p>
  );
}
