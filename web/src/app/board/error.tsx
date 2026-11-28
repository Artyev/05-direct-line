"use client";

// Error boundary for all JobBoard pages (e.g. database or seed file unavailable).
export default function BoardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="max-w-xl mx-auto bg-white border border-red-200 rounded-xl p-6 space-y-3">
      <h1 className="text-lg font-semibold text-red-800">JobBoard could not load this page</h1>
      <p className="text-sm text-stone-600">
        The job data is temporarily unavailable. Try again; if it keeps failing, check the server log
        {error.digest ? ` (reference ${error.digest})` : ""}.
      </p>
      <button onClick={reset} className="rounded-lg bg-teal-700 text-white px-4 py-2 text-sm font-medium hover:bg-teal-800">
        Try again
      </button>
    </div>
  );
}
