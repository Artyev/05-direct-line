// Import an existing CV (PDF) or the SIMULATED demo resume.
import { ImportShell } from "../../import-shell";
import { importFrom } from "../../import-from";
import { ResumeImportForms } from "./resume-forms";

export default async function ResumeImportPage({ searchParams }: PageProps<"/onboarding/import/resume">) {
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

