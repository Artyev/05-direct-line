// Import from Git: GitHub URL tab, local folder tab, and the SIMULATED demo repository.
import { ImportShell } from "../../import-shell";
import { importFrom } from "../../import-from";
import { localRepoImportEnabled } from "@/lib/import/local-git";
import { GitImportForms } from "./git-forms";

export default async function GitImportPage({ searchParams }: PageProps<"/onboarding/import/git">) {
  const from = importFrom((await searchParams).from);
  return (
    <ImportShell
      from={from}
      title="Import a Git repository"
      subtitle="We read manifests, CI files and container files, then ask you what you did yourself."
    >
      <GitImportForms from={from} localEnabled={localRepoImportEnabled()} />
    </ImportShell>
  );
}

