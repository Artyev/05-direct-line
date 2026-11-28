// Import AI coding sessions (.jsonl from Claude Code or Codex) or the SIMULATED demo sessions.
import { ImportShell } from "../../import-shell";
import { SessionsImportForms } from "./sessions-forms";

export default function SessionsImportPage() {
  return (
    <ImportShell
      title="Import AI coding sessions"
      subtitle="We separate what you asked for from what the AI generated, so you can decide what you did yourself."
    >
      <SessionsImportForms />
    </ImportShell>
  );
}

