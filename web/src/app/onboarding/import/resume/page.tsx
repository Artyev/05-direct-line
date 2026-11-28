// Import an existing CV (PDF) or the SIMULATED demo resume.
import { ImportShell } from "../../import-shell";
import { ResumeImportForms } from "./resume-forms";

export default function ResumeImportPage() {
  return (
    <ImportShell
      title="Import your resume"
      subtitle="We read the text of your PDF and turn every listed skill into a suggestion you confirm."
    >
      <ResumeImportForms />
    </ImportShell>
  );
}

