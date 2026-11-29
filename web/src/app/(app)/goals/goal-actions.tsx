// Accept / Skip / Mark done buttons of one goal card. Client component: useActionState over setGoalStatusAction.
"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { GoalStatus } from "@/lib/weekly-goals";
import { setGoalStatusAction, type GoalActionResult } from "./actions";

const INITIAL: GoalActionResult = { ok: true };

const BUTTONS: { status: Exclude<GoalStatus, "suggested">; label: string; variant: "primary" | "secondary" }[] = [
  { status: "accepted", label: "Accept", variant: "primary" },
  { status: "skipped", label: "Skip", variant: "secondary" },
  { status: "done", label: "Mark done", variant: "secondary" },
];

export function GoalActions({ id, status }: { id: string; status: GoalStatus }) {
  const [state, formAction, pending] = useActionState(setGoalStatusAction, INITIAL);
  const buttons = BUTTONS.filter((button) => button.status !== status);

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
