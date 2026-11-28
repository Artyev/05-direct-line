// Auto mode card on /applications. Shows the threshold and how many jobs qualify, then runs autoSendAction.
// Client component: useActionState over the Server Action; the offer ids travel in a hidden field.
"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { autoSendAction, type AutoSendResult } from "./actions";

const INITIAL: AutoSendResult = { ok: false, items: [] };

export function AutoModeCard({
  enabled,
  threshold,
  candidates,
}: {
  enabled: boolean;
  threshold: number;
  candidates: { id: string; title: string; score: number | null }[];
}) {
  const [state, formAction, pending] = useActionState(autoSendAction, INITIAL);

  if (!enabled) {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
        <p className="font-medium text-slate-900">Auto mode is off — change it in Search preferences</p>
        <Link
          href="/onboarding?step=3"
          className="mt-1 inline-block text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          Open Search preferences
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
      <p className="font-medium text-slate-900">
        Auto mode · threshold <span className="font-mono">{threshold}</span>
      </p>
      <p className="mt-1">
        <span className="font-mono">{candidates.length}</span> jobs in your search score ≥ <span className="font-mono">{threshold}</span> and have no application yet.
      </p>
      <form action={formAction} className="mt-3 space-y-2">
        <input type="hidden" name="offerIds" value={candidates.slice(0, 5).map((job) => job.id).join(",")} />
        <Button type="submit" disabled={pending || candidates.length === 0}>
          {pending ? "Sending…" : "Prepare & send (max 5)"}
        </Button>
        <p className="text-xs text-slate-600">
          Each job gets a fresh resume from verified facts, then goes to JobBoard, our simulated portal.
        </p>
      </form>
      {state.message ? (
        <p role="status" className="mt-2 text-sm text-slate-800">
          {state.message}
        </p>
      ) : null}
      {state.items.length > 0 ? (
        <ul className="mt-2 space-y-1 text-xs">
          {state.items.map((item) => (
            <li key={item.offerId} className={item.ok ? "text-green-700" : "text-red-700"}>
              {item.offerId} — {item.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

