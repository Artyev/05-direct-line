"use client";

// Job picker + Generate on /resume. Choosing another job opens that job's resume (URL ?offer=), so the
// picker and the draft below always show the same job; Generate builds a draft from verified facts only.
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { generateResumeAction, type ResumeActionResult } from "./actions";

export type JobOption = { id: string; label: string };

const initial: ResumeActionResult = { ok: false };

export function SetupForm({
  options,
  selectedId,
  hasDraft,
}: {
  options: JobOption[];
  selectedId: string;
  hasDraft: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(generateResumeAction, initial);

  return (
    <form action={formAction} className="space-y-2">
      <label htmlFor="offerId" className="block text-sm font-medium text-slate-900">
        Job
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <select
          id="offerId"
          name="offerId"
          key={selectedId}
          defaultValue={selectedId}
          onChange={(event) => router.push(`/resume?offer=${encodeURIComponent(event.target.value)}`)}
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <Button type="submit" variant={hasDraft ? "secondary" : "primary"} disabled={pending}>
          {pending ? "Writing from verified facts…" : hasDraft ? "Regenerate" : "Generate resume"}
        </Button>
      </div>
      {state.errors?.offerId ? <p className="text-sm text-red-700">{state.errors.offerId}</p> : null}
      {!state.ok && state.message ? <p className="text-sm text-red-700">{state.message}</p> : null}
    </form>
  );
}
