// Skeleton for the job detail page.
export default function JobDetailLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading job">
      <div className="h-4 w-24 animate-pulse rounded bg-slate-200/60" />
      <div className="h-10 w-2/3 animate-pulse rounded bg-slate-200/70" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200/60" />
      <div className="h-40 animate-pulse rounded-xl bg-slate-200/50" />
      <div className="h-64 animate-pulse rounded-xl bg-slate-200/50" />
    </div>
  );
}
