"use client";

// PDF upload form plus the demo resume button.
import { useActionState, useState } from "react";
import { formUploadError, UPLOAD_LIMIT_LABEL } from "@/lib/upload-limit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ErrorBanner, FromField, SubmitButton } from "../../import-shell";
import type { ImportFrom } from "../../import-from";
import { importDemoResumeAction, importResumeAction, type ImportResult } from "../../import-actions";

const INITIAL: ImportResult = { ok: false };

export function ResumeImportForms({ from }: { from: ImportFrom }) {
  const [state, action] = useActionState(importResumeAction, INITIAL);
  const [demoState, demoAction] = useActionState(importDemoResumeAction, INITIAL);
  const [sizeError, setSizeError] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <Card>
        <form
          action={action}
          onSubmit={(event) => {
            const error = formUploadError(event.currentTarget, "file");
            setSizeError(error);
            if (error) event.preventDefault();
          }}
          className="space-y-4"
        >
          <FromField from={from} />
          <div>
            <label htmlFor="file" className="block text-sm font-medium text-slate-900">
              Resume PDF (up to {UPLOAD_LIMIT_LABEL})
            </label>
            <input
              id="file"
              name="file"
              type="file"
              accept="application/pdf,.pdf"
              className="mt-1 block w-full text-sm text-slate-700"
            />
          </div>
          <ErrorBanner error={sizeError ?? state.error} />
          <SubmitButton>Read resume</SubmitButton>
        </form>
      </Card>

      <Card>
        <h2 className="text-sm font-semibold text-slate-900">No PDF handy?</h2>
        <p className="mt-1 text-sm text-slate-600">Load a SIMULATED demo resume (Alex Kovac) to try the flow.</p>
        <form action={demoAction} className="mt-4">
          <FromField from={from} />
          <ErrorBanner error={demoState.error} />
          <Button type="submit" variant="secondary">
            Use demo resume
          </Button>
        </form>
      </Card>
    </div>
  );
}

