"use client";

// Generate / Regenerate on /resume for the job in the URL (?offer=); the draft is built from verified facts only.
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { generateResumeAction, type ResumeActionResult } from "./actions";

const initial: ResumeActionResult = { ok: false };

export function GenerateForm({ offerId, hasDraft }: { offerId: string; hasDraft: boolean }) {
  const [state, formAction, pending] = useActionState(generateResumeAction, initial);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="offerId" value={offerId} />
      <Button type="submit" variant={hasDraft ? "secondary" : "primary"} disabled={pending}>
        {pending ? "Writing from verified facts…" : hasDraft ? "Regenerate" : "Generate resume"}
      </Button>
      {state.errors?.offerId ? <p className="text-sm text-red-700">{state.errors.offerId}</p> : null}
      {!state.ok && state.message ? <p className="text-sm text-red-700">{state.message}</p> : null}
    </form>
  );
}
