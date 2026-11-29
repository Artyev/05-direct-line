// The next step of one goal card, one primary action per state: suggested → Accept (or Skip), accepted → Mark done
// (or Skip), skipped → Bring back, done → nothing to do. Client component: useActionState over setGoalStatusAction.
"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { GoalStatus } from "@/lib/weekly-goals";
import { setGoalStatusAction, type GoalActionResult } from "./actions";

const INITIAL: GoalActionResult = { ok: true };

type Next = { status: Exclude<GoalStatus, "suggested">; label: string; variant: "primary" | "secondary" };

const NEXT: Record<GoalStatus, Next[]> = {
  suggested: [
    { status: "accepted", label: "Accept", variant: "primary" },
    { status: "skipped", label: "Skip", variant: "secondary" },
  ],
  accepted: [
    { status: "done", label: "Mark done", variant: "primary" },
    { status: "skipped", label: "Skip", variant: "secondary" },
  ],
  skipped: [{ status: "accepted", label: "Bring back", variant: "secondary" }],
  done: [],
};

export function GoalActions({ id, status }: { id: string; status: GoalStatus }) {
  const [state, formAction, pending] = useActionState(setGoalStatusAction, INITIAL);
  const buttons = NEXT[status];
  if (buttons.length === 0) return null;

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        {buttons.map((button) => (
          <Button key={button.status} type="submit" name="status" value={button.status} variant={button.variant} disabled={pending}>
            {button.label}
          </Button>
        ))}
      </div>
      {!state.ok && state.message ? (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
