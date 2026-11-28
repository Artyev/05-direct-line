"use client";

// Manual "Add experience" form (?add=1). Saves with source_kind "manual".
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { addManualSkillAction, type ActionResult } from "./actions";

const INITIAL: ActionResult = { ok: false };

export function ManualSkillForm() {
  const [state, formAction, pending] = useActionState(addManualSkillAction, INITIAL);

  return (
    <Card className="mb-6">
      <h2 className="text-base font-semibold text-slate-900">Add experience</h2>
      <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="name" className="block text-sm font-medium text-slate-900">Skill</label>
          <input
            id="name"
            name="name"
            required
            maxLength={80}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.name ? <p className="mt-1 text-xs text-red-700">{state.errors.name}</p> : null}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="contribution" className="block text-sm font-medium text-slate-900">
            What did you do with it?
          </label>
          <textarea
            id="contribution"
            name="contribution"
            required
            rows={3}
            maxLength={300}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.contribution ? (
            <p className="mt-1 text-xs text-red-700">{state.errors.contribution}</p>
          ) : null}
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium text-slate-900">Did you build it?</legend>
          <div className="mt-2 flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" name="status" value="verified" defaultChecked /> I did this myself
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="status" value="partial" /> I ran / debugged it, didn&apos;t build it
            </label>
          </div>
          {state.errors?.status ? <p className="mt-1 text-xs text-red-700">{state.errors.status}</p> : null}
        </fieldset>
        <div className="sm:col-span-2">
          <label htmlFor="projectName" className="block text-sm font-medium text-slate-900">
            Project (optional)
          </label>
          <input
            id="projectName"
            name="projectName"
            maxLength={120}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.projectName ? (
            <p className="mt-1 text-xs text-red-700">{state.errors.projectName}</p>
          ) : null}
        </div>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save skill"}</Button>
          {state.message ? <p className="text-sm text-green-700">{state.message}</p> : null}
        </div>
      </form>
    </Card>
  );
}
