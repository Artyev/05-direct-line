// Suspense boundary for this dynamic JobBoard route (Cache Components: the offer is read per request).
export default function Loading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-20 rounded-xl bg-stone-200/60 animate-pulse" />
      ))}
    </div>
  );
}
