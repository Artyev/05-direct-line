"use client";

// Upload form for .jsonl sessions plus the demo sessions button.
import { useActionState, useState } from "react";
import { formUploadError, UPLOAD_LIMIT_LABEL } from "@/lib/upload-limit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ErrorBanner, FromField, SubmitButton } from "../../import-shell";
import type { ImportFrom } from "../../import-from";
import {
  importDemoSessionsAction,
  importSessionsAction,
  type ImportResult,
} from "../../import-actions";

const INITIAL: ImportResult = { ok: false };

export function SessionsImportForms({ from }: { from: ImportFrom }) {
  const [state, action] = useActionState(importSessionsAction, INITIAL);
  const [demoState, demoAction] = useActionState(importDemoSessionsAction, INITIAL);
  const [sizeError, setSizeError] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <Card>
        <form
          action={action}
          onSubmit={(event) => {
            const error = formUploadError(event.currentTarget, "files");
            setSizeError(error);
            if (error) event.preventDefault();
          }}
          className="space-y-4"
        >
          <FromField from={from} />
          <div>
            <label htmlFor="files" className="block text-sm font-medium text-slate-900">
              Session files (.jsonl, up to {UPLOAD_LIMIT_LABEL} in total)
            </label>
            <input
              id="files"
              name="files"
              type="file"
              multiple
              accept=".jsonl,application/x-ndjson"
              className="mt-1 block w-full text-sm text-slate-700"
            />
            <p className="mt-2 text-xs text-slate-500">
              Claude Code: ~/.claude/projects/&lt;project&gt;/*.jsonl · Codex: ~/.codex/sessions/YYYY/MM/DD/*.jsonl
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Files are read on this computer; only the compact transcript is sent to the AI model.
            </p>
          </div>
          <ErrorBanner error={sizeError ?? state.error} />
          <SubmitButton>Read sessions</SubmitButton>
        </form>
      </Card>

      <Card>
        <h2 className="text-sm font-semibold text-slate-900">Try it without your own files</h2>
        <p className="mt-1 text-sm text-slate-600">
          Load two SIMULATED demo sessions (one Claude Code, one Codex) to see the review flow.
        </p>
        <form action={demoAction} className="mt-4">
          <FromField from={from} />
          <ErrorBanner error={demoState.error} />
          <Button type="submit" variant="secondary">
            Use demo sessions
          </Button>
        </form>
      </Card>
    </div>
  );
}

