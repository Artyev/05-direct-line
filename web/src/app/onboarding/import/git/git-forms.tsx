"use client";

// Two tabs (GitHub URL / Local folder) plus the demo repository button. Each form posts to a Server Action.
import { useActionState, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ErrorBanner, FromField, SubmitButton } from "../../import-shell";
import type { ImportFrom } from "../../import-from";
import {
  importDemoRepoAction,
  importGithubAction,
  importLocalRepoAction,
  type ImportResult,
} from "../../import-actions";

const INITIAL: ImportResult = { ok: false };

type Tab = "github" | "local";

export function GitImportForms({ localEnabled, from }: { localEnabled: boolean; from: ImportFrom }) {
  const [tab, setTab] = useState<Tab>("github");
  const [githubState, githubAction] = useActionState(importGithubAction, INITIAL);
  const [localState, localAction] = useActionState(importLocalRepoAction, INITIAL);
  const [demoState, demoAction] = useActionState(importDemoRepoAction, INITIAL);

  return (
    <div className="space-y-6">
      <nav aria-label="Git source" className="flex gap-1 border-b border-slate-200">
        {(localEnabled ? (["github", "local"] as Tab[]) : (["github"] as Tab[])).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              tab === id ? "border-blue-700 font-medium text-blue-700" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {id === "github" ? "GitHub URL" : "Local folder"}
          </button>
        ))}
      </nav>

      {tab === "github" ? (
        <Card>
          <form action={githubAction} className="space-y-4">
          <FromField from={from} />
            <div>
              <label htmlFor="url" className="block text-sm font-medium text-slate-900">
                Repository URL
              </label>
              <input
                id="url"
                name="url"
                type="url"
                placeholder="https://github.com/owner/repo"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
            <div>
              <label htmlFor="author" className="block text-sm font-medium text-slate-900">
                Your GitHub username (optional, filters commits)
              </label>
              <input
                id="author"
                name="author"
                type="text"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
            <ErrorBanner error={githubState.error} />
            <SubmitButton>Read repository</SubmitButton>
          </form>
        </Card>
      ) : (
        <Card>
          <form action={localAction} className="space-y-4">
          <FromField from={from} />
            <div>
              <label htmlFor="path" className="block text-sm font-medium text-slate-900">
                Absolute path to the repository
              </label>
              <input
                id="path"
                name="path"
                type="text"
                placeholder="/Users/alex/code/partner-api"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
              <p className="mt-1 text-xs text-slate-500">
                Local folder — works when JobMaxxer runs on your computer.
              </p>
            </div>
            <ErrorBanner error={localState.error} />
            <SubmitButton>Read folder</SubmitButton>
          </form>
        </Card>
      )}

      <Card>
        <h2 className="text-sm font-semibold text-slate-900">No repository handy?</h2>
        <p className="mt-1 text-sm text-slate-600">
          Load a SIMULATED demo repository snapshot (alex-k/partner-api) to try the flow offline.
        </p>
        <form action={demoAction} className="mt-4">
          <FromField from={from} />
          <ErrorBanner error={demoState.error} />
          <Button type="submit" variant="secondary">
            Use demo repository
          </Button>
        </form>
      </Card>
    </div>
  );
}

