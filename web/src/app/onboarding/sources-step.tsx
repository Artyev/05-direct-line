// Step 1 when a profile exists: source cards (disabled until 02b) + demo loader.
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DemoLoader } from "./demo-loader";

type Source = { title: string; description: string; enabled: boolean };

const SOURCES: Source[] = [
  {
    title: "GitHub or GitLab",
    description: "Import repositories and the files that prove your skills.",
    enabled: false,
  },
  {
    title: "Local Codex or Claude Code sessions",
    description: "Turn your AI-assisted work into honest, verifiable evidence.",
    enabled: false,
  },
  {
    title: "Existing resume",
    description: "Upload a PDF and we extract the skills you already list.",
    enabled: false,
  },
];

export function SourcesStep() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-slate-900">Connect your experience sources</h2>
        <p className="mt-1 text-sm text-slate-600">
          We pull evidence from your code and documents so every claim in your resume is backed by something real.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <ul className="space-y-4">
            {SOURCES.map((source) => (
              <li key={source.title} className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{source.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{source.description}</p>
                </div>
                <button
                  type="button"
                  disabled
                  className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-500"
                >
                  Available in the next build
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h3 className="text-sm font-semibold text-slate-900">Can&apos;t access a source?</h3>
          <p className="mt-1 text-sm text-slate-600">Add experience by hand — it works just as well.</p>
          <LinkButton href="/onboarding?step=2" variant="secondary" className="mt-4">
            Add experience manually
          </LinkButton>
        </Card>
      </div>

      <DemoLoader />

      <div className="flex justify-end">
        <LinkButton href="/onboarding?step=2">Continue to review</LinkButton>
      </div>
    </div>
  );
}
