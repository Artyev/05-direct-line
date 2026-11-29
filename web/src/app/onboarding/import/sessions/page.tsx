// Import AI coding sessions (.jsonl from Claude Code or Codex) or the SIMULATED demo sessions.
import { Suspense } from "react";
import { ImportShell } from "../../import-shell";
import { importFrom } from "../../import-from";
import { SessionsImportForms } from "./sessions-forms";

/** Reads ?from= (request data), so it renders inside <Suspense> (Cache Components). */
async function Content({ searchParams }: { searchParams: PageProps<"/onboarding/import/sessions">["searchParams"] }) {
  const from = importFrom((await searchParams).from);
  return (
    <ImportShell
      from={from}
      title="Import AI coding sessions"
      subtitle="We separate what you asked for from what the AI generated, so you can decide what you did yourself."
    >
      <SessionsImportForms from={from} />
    </ImportShell>
  );
}

export default function SessionsImportPage({ searchParams }: PageProps<"/onboarding/import/sessions">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

