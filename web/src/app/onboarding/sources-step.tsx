// Step 1 when a profile exists: source cards linking to the three import pages + demo loader.
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DemoLoader } from "./demo-loader";

type Source = { title: string; description: string; href: string };

const SOURCES: Source[] = [
  {
    title: "GitHub or GitLab",
    description: "Import repositories and the files that prove your skills.",
    href: "/onboarding/import/git",
  },
  {
    title: "Local Codex or Claude Code sessions",
    description: "Turn your AI-assisted work into honest, verifiable evidence.",
    href: "/onboarding/import/sessions",
  },
  {
    title: "Existing resume",
    description: "Upload a PDF and we extract the skills you already list.",
    href: "/onboarding/import/resume",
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
                <LinkButton href={source.href} variant="secondary" className="shrink-0">
                  Import
                </LinkButton>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h3 className="text-sm font-semibold text-slate-900">Can&apos;t access a source?</h3>
          <p className="mt-1 text-sm text-slate-600">Add experience by hand — it works just as well.</p>
          <LinkButton href="/experience?add=1" variant="secondary" className="mt-4">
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

