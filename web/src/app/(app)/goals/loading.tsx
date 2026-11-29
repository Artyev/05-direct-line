// Skeleton for /goals while the offer search, gap analysis and stored goals are read.
export default function GoalsLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading weekly goals">
      <div className="h-10 w-72 animate-pulse rounded bg-slate-200/70" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-80 animate-pulse rounded-xl bg-slate-200/50" />
        <div className="h-80 animate-pulse rounded-xl bg-slate-200/50" />
        <div className="h-80 animate-pulse rounded-xl bg-slate-200/50" />
      </div>
    </div>
  );
}
