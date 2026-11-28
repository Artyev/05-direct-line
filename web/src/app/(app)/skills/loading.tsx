// Skeleton for the skill-gaps page while the offer search and gap analysis run.
export default function SkillsLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading skill gaps">
      <div className="h-10 w-56 animate-pulse rounded bg-slate-200/70" />
      <div className="h-4 w-72 animate-pulse rounded bg-slate-200/60" />
      <div className="h-56 animate-pulse rounded-xl bg-slate-200/50" />
      <div className="h-96 animate-pulse rounded-xl bg-slate-200/50" />
    </div>
  );
}
