// Inbox bar on /applications: "Connect email (demo)" → the SIMULATED demo inbox, then "Sync" / "Disconnect".
// Client component over the Server Actions in inbox-actions.ts. Dates arrive pre-formatted from the server.
"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  connectEmailAction,
  disconnectEmailAction,
  syncEmailAction,
  type InboxActionResult,
} from "./inbox-actions";

const INITIAL: InboxActionResult = { ok: false };

const DEMO_NOTE = "SIMULATED demo inbox; a real version would read Gmail or Outlook, read-only.";

function Status({ state }: { state: InboxActionResult }) {
  if (!state.message) return null;
  return (
    <p role="status" className={`text-xs ${state.ok ? "text-slate-700" : "text-red-700"}`}>
      {state.message}
    </p>
  );
}

export function InboxBar({
  connected,
  lastSynced,
  simulateButton,
}: {
  connected: boolean;
  lastSynced: string | null;
  /** The older "Simulate employer replies" button, offered while no inbox is connected. */
  simulateButton: ReactNode;
}) {
  const [connectState, connect, connecting] = useActionState(connectEmailAction, INITIAL);
  const [syncState, sync, syncing] = useActionState(syncEmailAction, INITIAL);
  const [disconnectState, disconnect, disconnecting] = useActionState(disconnectEmailAction, INITIAL);

  if (!connected) {
    return (
      <section aria-label="Email inbox" className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium text-slate-900">Email not connected</p>
            <p className="text-xs text-slate-600">
              Connect to track interviews, rejections and offers in one place. {DEMO_NOTE}
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-2">
            <form action={connect}>
              <Button type="submit" disabled={connecting}>
                {connecting ? "Connecting…" : "Connect email (demo)"}
              </Button>
            </form>
            {simulateButton}
          </div>
        </div>
        <Status state={connectState} />
        <Status state={disconnectState} />
      </section>
    );
  }

  return (
    <section aria-label="Email inbox" className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-slate-900">
            Email connected · {lastSynced ? `last synced ${lastSynced}` : "not synced yet"}
          </p>
          <p className="text-xs text-slate-600">{DEMO_NOTE} Each sync plays one week.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={sync}>
            <Button type="submit" disabled={syncing}>
              {syncing ? "Syncing…" : "Sync"}
            </Button>
          </form>
          <form action={disconnect}>
            <button
              type="submit"
              disabled={disconnecting}
              className="px-2 py-2 text-sm text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline disabled:opacity-60"
            >
              Disconnect
            </button>
          </form>
        </div>
      </div>
      <Status state={connectState} />
      <Status state={syncState} />
    </section>
  );
}
