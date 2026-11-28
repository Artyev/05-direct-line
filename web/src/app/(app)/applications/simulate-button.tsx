// "Simulate employer replies" button on /applications. Client component over simulateRepliesAction.
// The replies are SIMULATED for the demo — the label says so next to the result.
"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { simulateRepliesAction, type ApplicationsActionResult } from "./actions";

const INITIAL: ApplicationsActionResult = { ok: false };

export function SimulateButton() {
  const [state, formAction, pending] = useActionState(simulateRepliesAction, INITIAL);
  return (
    <div className="flex flex-col items-end gap-1">
      <form action={formAction}>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Simulating…" : "Simulate employer replies"}
        </Button>
      </form>
      {state.message ? (
        <p role="status" className="text-xs text-slate-600">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}

