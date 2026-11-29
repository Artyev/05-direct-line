// Buttons under an email the matcher was unsure about: assign it to one of the candidate applications,
// or mark it as not about any application. Client component over inbox-actions.ts.
"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { assignEmailAction, dismissEmailAction, type InboxActionResult } from "./inbox-actions";

const INITIAL: InboxActionResult = { ok: false };

export function EmailConfirmForm({
  emailId,
  candidates,
}: {
  emailId: number;
  candidates: { id: number; label: string }[];
}) {
  const [assignState, assign, assigning] = useActionState(assignEmailAction, INITIAL);
  const [dismissState, dismiss, dismissing] = useActionState(dismissEmailAction, INITIAL);
  const message = assignState.message ?? dismissState.message;
  const failed = (assignState.message && !assignState.ok) || (dismissState.message && !dismissState.ok);
  return (
    <div className="mt-2 space-y-1">
      <div className="flex flex-wrap gap-2">
        {candidates.map((candidate) => (
          <form key={candidate.id} action={assign}>
            <input type="hidden" name="emailId" value={emailId} />
            <input type="hidden" name="applicationId" value={candidate.id} />
            <Button type="submit" disabled={assigning || dismissing}>
              Yes, it is {candidate.label}
            </Button>
          </form>
        ))}
        <form action={dismiss}>
          <input type="hidden" name="emailId" value={emailId} />
          <Button type="submit" variant="secondary" disabled={assigning || dismissing}>
            Not about my applications
          </Button>
        </form>
      </div>
      {message ? (
        <p role="status" className={`text-xs ${failed ? "text-red-700" : "text-slate-700"}`}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
