"use client";

export default function ExperienceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="max-w-xl rounded-xl border border-red-200 bg-white p-6">
      <h1 className="text-lg font-semibold text-red-800">Could not load your experience</h1>
      <p className="mt-2 text-sm text-slate-600">
        Try again{error.digest ? ` (reference ${error.digest})` : ""}.
      </p>
      <button
        onClick={reset}
        className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
      >
        Try again
      </button>
    </div>
  );
}
