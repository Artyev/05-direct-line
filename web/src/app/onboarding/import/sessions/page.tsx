// Import AI coding sessions (.jsonl from Claude Code or Codex) or the SIMULATED demo sessions.
import { ImportShell } from "../../import-shell";
import { importFrom } from "../../import-from";
import { SessionsImportForms } from "./sessions-forms";

export default async function SessionsImportPage({ searchParams }: PageProps<"/onboarding/import/sessions">) {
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

