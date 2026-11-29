"use client";

// "Load demo profile" button. SIMULATED candidate. With a profile it asks first (no window.confirm), because the
// demo replaces that profile; on a fresh install there is nothing to replace, so one click loads it.
import { useActionState, useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { loadDemoProfileAction, type ActionResult } from "./actions";

const INITIAL: ActionResult = { ok: false };

export function DemoLoader({ hasProfile = true }: { hasProfile?: boolean }) {
  const [state, formAction, pending] = useActionState(loadDemoProfileAction, INITIAL);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-100/60 p-4">
      <p className="text-sm text-slate-700">
        Just looking?{" "}
        <span className="font-semibold text-slate-900">Load demo profile</span>
      </p>
      <p className="mt-1 text-xs text-slate-500">
        {hasProfile ? "Replaces your profile with" : "Try JobMaxxer as"} Alex Kovac, a SIMULATED candidate with three weeks of history: applications, employer emails and weekly goals.
      </p>
      <form action={formAction} className="mt-3 flex items-center gap-3">
        {hasProfile ? null : <input type="hidden" name="then" value="jobs" />}
        {confirming ? (
          <>
            <Button type="submit" disabled={pending}>
              {pending ? "Loading…" : "Yes, replace my profile"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={pending}>
              Cancel
            </Button>
          </>
        ) : hasProfile ? (
          <Button type="button" variant="secondary" onClick={() => setConfirming(true)}>
            Load demo profile
          </Button>
        ) : (
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? "Loading…" : "Load demo profile"}
          </Button>
        )}
        {state.message ? (
          <p role="status" className={`text-xs ${state.ok ? "text-green-700" : "text-red-700"}`}>
            {state.message}
          </p>
        ) : null}
        {state.ok ? <LinkButton href="/jobs">Open the demo</LinkButton> : null}
      </form>
    </div>
  );
}
