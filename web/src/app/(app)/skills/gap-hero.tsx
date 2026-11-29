// Blue hero card for the selected gap: what it is, where to start, and what verifying it would change.
// The amber variant covers the FigJam idea "can't" ≠ "can, but it isn't visible".
import type { SkillGap } from "@/lib/gaps";
import type { SkillGuide } from "@/lib/skill-guide";
import { LinkButton } from "@/components/ui/button";

export function GapHero({
  gap,
  total,
  guide,
  aiGenerated,
  openProposal,
}: {
  gap: SkillGap;
  total: number;
  guide: SkillGuide | null;
  aiGenerated: boolean;
  openProposal: boolean;
}) {
  const mayAlreadyHaveIt =
    openProposal || gap.currentStatus === "needs_review" || gap.currentStatus === "partial";
  const verifyHref = openProposal
    ? "/interview"
    : `/experience?skill=${encodeURIComponent(gap.key)}`;
  const percent = total > 0 ? Math.round((gap.demand / total) * 100) : 0;

  return (
    <section aria-labelledby="gap-hero" className="mb-6 rounded-xl border border-blue-200 bg-[#EEF3FE] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="gap-hero" className="text-2xl font-semibold text-slate-900">
            Next skill to build: {gap.name}
          </h2>
          {guide ? <p className="mt-1 max-w-2xl text-sm text-slate-700">{guide.blurb}</p> : null}
          {aiGenerated ? (
            <p className="mt-1 text-xs text-slate-500">
              AI-generated guide (GLM-5.3) — a starting point, not a reviewed recommendation.
            </p>
          ) : null}
        </div>
        <LinkButton href={`/jobs?q=${encodeURIComponent(gap.name)}`} variant="secondary">
          Jobs with {gap.name}
        </LinkButton>
      </div>

      {mayAlreadyHaveIt ? (
        <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-medium text-amber-900">
            You may already have this. Verifying it takes minutes; learning it takes weeks.
          </p>
          <LinkButton href={verifyHref} className="mt-3">
            Verify {gap.name}
          </LinkButton>
        </div>
      ) : null}

      {guide ? (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-slate-900">Where to start</h3>
          <p className="mt-1 max-w-2xl text-sm text-slate-700">{guide.starter}</p>
        </div>
      ) : null}

      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs font-medium text-slate-600">Demand</dt>
          <dd className="mt-1 text-sm text-slate-900">
            {gap.demand} of {total} jobs mention {gap.name}
          </dd>
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-blue-200"
            role="progressbar"
            aria-label={`Share of jobs mentioning ${gap.name}`}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={gap.demand}
          >
            <div className="h-full rounded-full bg-blue-700" style={{ width: `${percent}%` }} />
          </div>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-600">Average match gain</dt>
          <dd className="mt-1 text-sm text-slate-900">about +{Math.round(gap.avgScoreGain)} points (estimated)</dd>
        </div>
        {gap.newFullMatches > 0 ? (
          <div>
            <dt className="text-xs font-medium text-slate-600">Completes</dt>
            <dd className="mt-1 text-sm text-slate-900">
              {gap.newFullMatches} {gap.newFullMatches === 1 ? "job" : "jobs"} where it is the only missing must-have
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <LinkButton href="/goals" variant={mayAlreadyHaveIt ? "secondary" : "primary"}>
          Make it this week&apos;s goal
        </LinkButton>
        {guide ? (
          <p className="text-xs text-slate-600">
            Difficulty: <span className="font-medium text-slate-900">{guide.difficulty}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}
