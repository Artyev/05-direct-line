// Import an existing CV (PDF) or the SIMULATED demo resume.
import { Suspense } from "react";
import { ImportShell } from "../../import-shell";
import { importFrom } from "../../import-from";
import { ResumeImportForms } from "./resume-forms";

/** Reads ?from= (request data), so it renders inside <Suspense> (Cache Components). */
async function Content({ searchParams }: { searchParams: PageProps<"/onboarding/import/resume">["searchParams"] }) {
  const from = importFrom((await searchParams).from);
  return (
    <ImportShell
      from={from}
      title="Import your resume"
      subtitle="We read the text of your PDF and turn every listed skill into a suggestion you confirm."
    >
      <ResumeImportForms from={from} />
    </ImportShell>
  );
}

export default function ResumeImportPage({ searchParams }: PageProps<"/onboarding/import/resume">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

