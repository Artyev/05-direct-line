// Skeleton for the jobs dashboard while the offer search runs.
export default function JobsLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading jobs">
      <div className="h-10 w-48 animate-pulse rounded bg-slate-200/70" />
      <div className="h-4 w-80 animate-pulse rounded bg-slate-200/60" />
      <div className="flex gap-2 pt-2">
        {[0, 1, 2, 3].map((chip) => (
          <div key={chip} className="h-8 w-28 animate-pulse rounded-full bg-slate-200/60" />
        ))}
      </div>
      <div className="h-24 animate-pulse rounded-xl bg-slate-200/50" />
      <div className="h-16 animate-pulse rounded-xl bg-slate-200/50" />
      <div className="h-96 animate-pulse rounded-xl bg-slate-200/50" />
    </div>
  );
}
