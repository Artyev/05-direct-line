// Import from Git: GitHub URL tab, local folder tab, and the SIMULATED demo repository.
import { Suspense } from "react";
import { ImportShell } from "../../import-shell";
import { importFrom } from "../../import-from";
import { localRepoImportEnabled } from "@/lib/import/local-git";
import { GitImportForms } from "./git-forms";

/** Reads ?from= (request data), so it renders inside <Suspense> (Cache Components). */
async function Content({ searchParams }: { searchParams: PageProps<"/onboarding/import/git">["searchParams"] }) {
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

export default function GitImportPage({ searchParams }: PageProps<"/onboarding/import/git">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

