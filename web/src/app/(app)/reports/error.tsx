"use client";

// Error boundary for /reports: a friendly message and a retry, never a stack trace.
export default function ReportsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-6">
      <h2 className="text-lg font-semibold text-red-800">The search reports could not be loaded</h2>
      <p className="mt-1 text-sm text-red-700">Something went wrong while reading the stored reports.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-md border border-red-300 bg-white px-4 py-2 text-sm text-red-800 hover:bg-red-100 focus-visible:ring-2 focus-visible:ring-red-500"
      >
        Try again
      </button>
    </div>
  );
}

