// "Share my outcomes anonymously for group insights (opt-in)" switch. Client component over setCohortOptInAction.
"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { setCohortOptInAction, type InboxActionResult } from "./inbox-actions";

const INITIAL: InboxActionResult = { ok: false };

export function CohortToggle({ optedIn }: { optedIn: boolean }) {
  const [state, formAction, pending] = useActionState(setCohortOptInAction, INITIAL);
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="optIn" value={optedIn ? "off" : "on"} />
      <p id="cohort-switch-label" className="text-xs text-slate-600">
        Share my outcomes anonymously for group insights (opt-in)
      </p>
      <Button
        type="submit"
        variant={optedIn ? "secondary" : "primary"}
        role="switch"
        aria-checked={optedIn}
        aria-labelledby="cohort-switch-label"
        disabled={pending}
      >
        {optedIn ? "Sharing on — turn off" : "Turn on sharing"}
      </Button>
      {state.message && !state.ok ? (
        <p role="status" className="text-xs text-red-700">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
