"use client";

// Error boundary for /resume: friendly message, retry, no stack trace.
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-6">
      <h2 className="text-lg font-semibold text-red-800">The resume page could not load</h2>
      <p className="mt-1 text-sm text-red-700">Something went wrong while reading your data. Try again.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        Try again
      </button>
    </div>
  );
}
