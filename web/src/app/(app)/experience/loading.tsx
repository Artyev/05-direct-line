export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading experience">
      <div className="h-10 w-56 rounded bg-slate-200/70 animate-pulse" />
      <div className="h-4 w-96 rounded bg-slate-200/60 animate-pulse" />
      <div className="mt-6 h-64 rounded-xl bg-slate-200/50 animate-pulse" />
    </div>
  );
}
