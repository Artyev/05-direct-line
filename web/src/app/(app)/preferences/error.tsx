"use client";

// Error boundary for /preferences: a friendly message and a retry, never a stack trace.
export default function PreferencesError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-6">
      <h2 className="text-lg font-semibold text-red-800">Your preferences could not be loaded</h2>
      <p className="mt-1 text-sm text-red-700">Something went wrong while reading your profile. Nothing was changed.</p>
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

