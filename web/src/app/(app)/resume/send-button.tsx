// "Approve & send to JobBoard" on /resume. Client component: useActionState over sendApplicationAction.
// The copy makes clear that JobBoard is our SIMULATED portal and nothing reaches a real employer.
"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { sendApplicationAction, type ResumeActionResult } from "./actions";

const INITIAL: ResumeActionResult = { ok: false };

export function SendButton({ offerId }: { offerId: string }) {
  const [state, formAction, pending] = useActionState(sendApplicationAction, INITIAL);
  const error = state.errors?.offerId;

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="offerId" value={offerId} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Approve & send to JobBoard"}
      </Button>
      <p className="text-xs text-slate-600">
        Sends this resume (PDF) and cover letter to JobBoard, our simulated portal. Nothing goes to a real employer.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </form>
  );
}

