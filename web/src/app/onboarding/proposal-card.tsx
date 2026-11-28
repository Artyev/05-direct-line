"use client";

// One skill proposal: evidence, actor badge, the question, a contribution field and four decisions.
import { useActionState } from "react";
import type { Proposal } from "@/lib/proposals";
import { sourceLabel } from "@/lib/source-label";
import { Button } from "@/components/ui/button";
import { resolveProposalAction, type ActionResult } from "./proposal-actions";

const INITIAL: ActionResult = { ok: false };

const ACTOR_STYLE: Record<Proposal["actor"], { label: string; className: string }> = {
  ai: { label: "AI generated", className: "bg-amber-100 text-amber-800" },
  user: { label: "You", className: "bg-green-100 text-green-800" },
  unclear: { label: "Unclear", className: "bg-slate-100 text-slate-700" },
};

const DECISIONS: { decision: "verified" | "partial" | "no_experience" | "dismiss"; label: string }[] = [
  { decision: "verified", label: "I did this myself" },
  { decision: "partial", label: "I ran / debugged it" },
  { decision: "no_experience", label: "No experience" },
  { decision: "dismiss", label: "Not relevant" },
];

export function ProposalCard({ proposal }: { proposal: Proposal }) {
  const [state, formAction, pending] = useActionState(resolveProposalAction, INITIAL);
  const actor = ACTOR_STYLE[proposal.actor];

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900">{proposal.skillName}</h3>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${actor.className}`}>{actor.label}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {sourceLabel({ source_kind: proposal.sourceKind, source_ref: proposal.sourceRef })}
      </p>

      <div className="mt-3 rounded-md bg-slate-900 p-3 font-mono text-xs text-slate-100">
        <p className="whitespace-pre-wrap break-words">{proposal.evidence}</p>
      </div>

      <p className="mt-3 text-sm text-slate-700">{proposal.question}</p>

      {proposal.actor === "ai" ? (
        <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Careful: interviewers will ask about this. Mark it verified only if you can explain it without the AI.
        </p>
      ) : null}

      <form action={formAction} className="mt-4 space-y-3">
        <input type="hidden" name="id" value={proposal.id} />
        <label htmlFor={`contribution-${proposal.id}`} className="block text-sm font-medium text-slate-900">
          What did you do yourself?
        </label>
        <textarea
          id={`contribution-${proposal.id}`}
          name="contribution"
          rows={2}
          maxLength={300}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
        />
        {state.errors?.contribution ? <p className="text-xs text-red-700">{state.errors.contribution}</p> : null}
        {state.message ? <p className="text-xs text-green-700">{state.message}</p> : null}

        <div className="flex flex-wrap gap-2">
          {DECISIONS.map((option) => (
            <Button
              key={option.decision}
              type="submit"
              name="decision"
              value={option.decision}
              variant={option.decision === "verified" ? "primary" : "secondary"}
              disabled={pending}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </form>
    </article>
  );
}

