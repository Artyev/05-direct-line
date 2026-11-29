// Auto mode card on /applications: the threshold, how many jobs qualify, and "Send them now" (the same run the
// daily search does automatically, see lib/auto-send-run.ts).
// Client component: useActionState over the Server Action, which recomputes the qualifying jobs itself.
"use client";

import { useActionState } from "react";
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

  // Review mode is the default; the card only exists while auto mode is on (switch it in Preferences).
  if (!enabled) return null;

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
      <p className="font-medium text-slate-900">
        Auto mode is on · the daily search sends jobs with a match of {threshold} or higher (max 5 per run)
      </p>
      <p className="mt-1">
        {candidates.length === 1 ? "1 job qualifies" : `${candidates.length} jobs qualify`} and {candidates.length === 1 ? "has" : "have"} no
        application yet. Each sent job is listed in the daily report.
      </p>
      <form action={formAction} className="mt-3 space-y-2">
        <Button type="submit" disabled={pending || candidates.length === 0}>
          {pending ? "Sending…" : "Send them now (max 5)"}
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
              {item.title} — {item.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

