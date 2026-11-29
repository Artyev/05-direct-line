"use client";

// "Run now" button for the daily search, with the result and a link to the new report.
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { runSearchNowAction, type RunNowResult } from "./search-actions";

const INITIAL: RunNowResult = { ok: false };

export function RunNowButton() {
  const [state, formAction, pending] = useActionState(runSearchNowAction, INITIAL);
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Searching…" : "Run now"}
      </Button>
      {state.message ? (
        <p role="status" className={`max-w-xs text-right text-xs ${state.ok ? "text-green-700" : "text-red-700"}`}>
          {state.message}
          {state.ok && state.runId ? (
            <>
              {" · "}
              <Link href={`/reports?id=${state.runId}`} className="underline underline-offset-2">
                Open report
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </form>
  );
}
