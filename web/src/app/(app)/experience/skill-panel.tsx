"use client";

// Right-hand verify panel for the selected skill. Three outcome buttons map to statuses.
import { useActionState } from "react";
import type { ProfileSkillRow } from "@/lib/profile";
import { sourceLabel } from "@/lib/source-label";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { removeSkillAction, setSkillDecisionAction, type ActionResult } from "./actions";

const INITIAL: ActionResult = { ok: false };

const OUTCOMES: { status: "verified" | "partial" | "no_experience"; label: string }[] = [
  { status: "verified", label: "I did this myself" },
  { status: "partial", label: "I ran / debugged it, didn't build it" },
  { status: "no_experience", label: "No experience" },
];

export function SkillPanel({ skill }: { skill: ProfileSkillRow | null }) {
  if (!skill) return <HowStatusesWork />;
  return <VerifyPanel skill={skill} />;
}

function HowStatusesWork() {
  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-base font-semibold text-slate-900">How statuses work</h2>
      <ul className="mt-4 space-y-3 text-sm">
        <li><StatusBadge status="verified" /> — you built it yourself.</li>
        <li><StatusBadge status="partial" /> — you ran or debugged it.</li>
        <li><StatusBadge status="needs_review" /> — found in a source, not yet confirmed.</li>
        <li><StatusBadge status="no_experience" /> — you have not done it.</li>
      </ul>
    </aside>
  );
}

function VerifyPanel({ skill }: { skill: ProfileSkillRow }) {
  const [state, formAction, pending] = useActionState(setSkillDecisionAction, INITIAL);
  const [removeState, removeAction, removing] = useActionState(removeSkillAction, INITIAL);

  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-base font-semibold text-slate-900">Verify {skill.name}</h2>
      <p className="mt-1 text-sm text-slate-600">
        Found in {sourceLabel({ source_kind: skill.source_kind, source_ref: skill.source_ref })}
      </p>

      {skill.evidence ? (
        <div className="mt-4 rounded-md bg-slate-900 p-3 font-mono text-xs text-slate-100">
          <p className="whitespace-pre-wrap break-words">{skill.evidence}</p>
          {skill.source_ref ? <p className="mt-2 text-slate-400">{skill.source_ref}</p> : null}
        </div>
      ) : null}

      <form action={formAction} className="mt-4 space-y-3">
        <input type="hidden" name="key" value={skill.key} />
        <label htmlFor="contribution" className="block text-sm font-medium text-slate-900">
          What did you contribute?
        </label>
        <textarea
          id="contribution"
          name="contribution"
          defaultValue={skill.contribution ?? ""}
          rows={3}
          maxLength={300}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
        />
        {state.errors?.contribution ? (
          <p className="text-xs text-red-700">{state.errors.contribution}</p>
        ) : null}

        <div className="flex flex-col gap-2">
          {OUTCOMES.map((outcome) => (
            <button
              key={outcome.status}
              type="submit"
              name="status"
              value={outcome.status}
              disabled={pending}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60"
            >
              {outcome.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          Only skills you did yourself go into your resume as verified. Partial ones are worded carefully.
        </p>
        {state.message ? <p className="text-xs text-green-700">{state.message}</p> : null}
      </form>

      <form action={removeAction} className="mt-4">
        <input type="hidden" name="key" value={skill.key} />
        <Button type="submit" variant="secondary" disabled={removing} className="!border-transparent !bg-transparent !px-0 !text-red-700 hover:!bg-transparent">
          Remove skill
        </Button>
        {removeState.message ? <p className="text-xs text-slate-500">{removeState.message}</p> : null}
      </form>
    </aside>
  );
}
