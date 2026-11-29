// Offer detail: reality check, requirements with verbatim evidence, match score, about the role.
// Adds the primary "Create resume" action that opens /resume for this offer.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { getJob } from "@/lib/jobs";
import { getProfile } from "@/lib/profile";

export default async function JobDetailPage({ params }: PageProps<"/jobs/[id]">) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) notFound();
  const job = await getJob(id, profile);
  if (!job) notFound();

  return (
    <>
      <PageHeader
        title={job.title}
        subtitle={[job.employer, job.city, job.salary_text].filter(Boolean).join(" · ")}
        actions={
          <LinkButton href={`/resume?offer=${encodeURIComponent(job.id)}`}>Create resume</LinkButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card>
            <h2 className="mb-3 text-lg font-semibold text-slate-900">Requirements</h2>
            <ul className="divide-y divide-slate-200">
              {job.requirements.map((match) => (
                <li key={match.requirement.name} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-slate-900">{match.requirement.name}</span>
                    <StatusBadge status={match.status} />
                  </div>
                  {match.requirement.evidence ? (
                    <blockquote className="mt-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-sm text-slate-600">
                      “{match.requirement.evidence}”
                    </blockquote>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>

          {Object.entries(job.sections).map(([heading, text]) => (
            <Card key={heading}>
              <h2 className="mb-2 text-lg font-semibold text-slate-900">{heading}</h2>
              <p className="max-w-[62ch] whitespace-pre-line text-sm leading-relaxed text-slate-700">{text}</p>
            </Card>
          ))}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Match score</p>
            <p className="mt-1 font-mono text-4xl font-bold text-blue-700">
              {job.score ?? "–"}
              <span className="ml-1 text-sm font-normal text-slate-500">/100</span>
            </p>
            <ul className="mt-3 space-y-1 text-sm text-slate-600">
              {job.summary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Card>
          {job.source_url ? (
            <p className="text-xs text-slate-500">
              Source:{" "}
              <Link href={job.source_url} className="underline" target="_blank" rel="noreferrer">
                profesia.sk
              </Link>
            </p>
          ) : null}
        </aside>
      </div>
    </>
  );
}
