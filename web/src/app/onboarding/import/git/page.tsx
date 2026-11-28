// Import from Git: GitHub URL tab, local folder tab, and the SIMULATED demo repository.
import { ImportShell } from "../../import-shell";
import { localRepoImportEnabled } from "@/lib/import/local-git";
import { GitImportForms } from "./git-forms";

export default function GitImportPage() {
  return (
    <ImportShell
      title="Import a Git repository"
      subtitle="We read manifests, CI files and container files, then ask you what you did yourself."
    >
      <GitImportForms localEnabled={localRepoImportEnabled()} />
    </ImportShell>
  );
}

