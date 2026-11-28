"use client";

// Setup card on /resume: pick one of the profile's top jobs and generate a resume from verified facts.
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { generateResumeAction, type ResumeActionResult } from "./actions";

export type JobOption = { id: string; label: string };

const initial: ResumeActionResult = { ok: false };

export function SetupForm({ options, selectedId }: { options: JobOption[]; selectedId: string }) {
  const [state, formAction, pending] = useActionState(generateResumeAction, initial);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="offerId" className="block text-sm font-medium text-slate-900">
          Job
        </label>
        <select
          id="offerId"
          name="offerId"
          defaultValue={selectedId}
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        {state.errors?.offerId ? <p className="mt-1 text-sm text-red-700">{state.errors.offerId}</p> : null}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Selecting verified facts… Writing with AI…" : "Generate resume"}
      </Button>
      {!state.ok && state.message ? <p className="text-sm text-red-700">{state.message}</p> : null}
    </form>
  );
}
