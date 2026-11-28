"use client";

// Error boundary for the skill-gaps page: explains the failure and offers a retry.
import { Button } from "@/components/ui/button";

export default function SkillsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div role="alert" className="max-w-xl rounded-xl border border-red-200 bg-white p-6">
      <h1 className="text-lg font-semibold text-red-800">The skill gaps could not load</h1>
      <p className="mt-2 text-sm text-slate-600">
        Something went wrong while analysing the offers snapshot. Try again
        {error.digest ? ` (reference ${error.digest})` : ""}.
      </p>
      <Button onClick={reset} className="mt-4">
        Try again
      </Button>
    </div>
  );
}
