// /resume — generate a resume and cover letter for one job from verified facts only.
// The LLM drafts wording; code picks the facts and checkDraft removes every untraceable line.
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { findApplicationByOffer } from "@/lib/applications";
import { formatDate } from "@/lib/format";
import { getJob, searchJobs } from "@/lib/jobs";
import { getProfile, listProjects } from "@/lib/profile";
import { buildFacts } from "@/lib/resume-facts";
import { getResume } from "@/lib/resumes";
import { Editor } from "./editor";
import { Preview, type EvidenceMap } from "./preview";
import { SendButton } from "./send-button";
import { SetupForm, type JobOption } from "./setup-form";

async function ResumeBody({ offerId, tab, evidence }: { offerId: string; tab: "resume" | "letter"; evidence: boolean }) {
  await connection();
  const profile = await getProfile();
  if (!profile) {
    return (
      <EmptyState
        title="Create your profile first"
        description="Direct Line needs your verified experience before it can draft a resume."
        actions={<LinkButton href="/onboarding">Start onboarding</LinkButton>}
      />
    );
  }

  const verifiedSkills = profile.skills.filter((skill) => skill.status === "verified" || skill.status === "partial");
  if (verifiedSkills.length === 0) {
    return (
      <EmptyState
        title="Verify at least one skill first"
        description="A resume may only contain verified facts. Confirm what you did yourself on My experience."
        actions={<LinkButton href="/experience">Go to My experience</LinkButton>}
      />
    );
  }

  const search = await searchJobs(profile);
  const options: JobOption[] = search.items.slice(0, 20).map((job) => ({
    id: job.id,
    label: `${job.title} · ${job.employer ?? "Employer not listed"} · ${job.score ?? "–"}`,
  }));
  const selectedId = offerId || options[0]?.id || "";

  const stored = selectedId ? await getResume(selectedId) : null;
  const job = selectedId ? await getJob(selectedId, profile) : null;
  const projects = await listProjects();
  const sent = selectedId ? await findApplicationByOffer(selectedId) : null;

  let evidenceMap: EvidenceMap = {};
  if (stored && job) {
    const { facts } = buildFacts(profile, projects, { requirements: job.requirements });
    evidenceMap = Object.fromEntries(facts.map((fact) => [fact.id, fact.source]));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-slate-900">Setup</h2>
          {options.length > 0 ? (
            <SetupForm options={options} selectedId={selectedId} />
          ) : (
            <p className="text-sm text-slate-600">No scored jobs yet — adjust your preferences on onboarding.</p>
          )}
        </Card>

        {stored ? (
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Editor</h2>
              {stored.draft.generator === "template" ? (
                <span className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-700">Template draft — AI unavailable</span>
              ) : null}
            </div>
            <Editor offerId={stored.offerId} draft={stored.draft} tab={tab} />
          </Card>
        ) : (
          <EmptyState
            title="No resume for this job yet"
            description="Pick a job above and click Generate resume. Only verified facts are used."
          />
        )}
      </div>

      <div className="space-y-4">
        {stored ? (
          <>
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">Preview</h2>
                <Link
                  href={`/resume?offer=${encodeURIComponent(stored.offerId)}&evidence=${evidence ? "0" : "1"}`}
                  className="text-xs text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {evidence ? "Hide evidence" : "Show evidence"}
                </Link>
              </div>
              <Preview
                draft={stored.draft}
                evidence={evidence ? evidenceMap : {}}
                name={profile.name}
                city={profile.city}
                email={profile.email}
              />
            </Card>

            {stored.draft.removed.length === 0 ? (
              <p className="text-sm text-green-700">
                0 unverified claims · {stored.draft.projects.reduce((sum, project) => sum + project.bullets.length, 0)} lines traced to your sources
              </p>
            ) : (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <p className="font-medium">{stored.draft.removed.length} line(s) removed by the claim check</p>
                <ul className="mt-1 list-disc pl-5">
                  {stored.draft.removed.map((item, index) => (
                    <li key={index}>
                      “{item.text}” — {item.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <LinkButton href={`/api/resume/${encodeURIComponent(stored.offerId)}/pdf`} variant="secondary">
                Download PDF
              </LinkButton>
            </div>

            {sent ? (
              <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                <p className="font-medium">Sent on {formatDate(sent.sentAt)}</p>
                <Link
                  href={`/applications?id=${sent.id}`}
                  className="text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  View application
                </Link>
              </div>
            ) : (
              <SendButton offerId={stored.offerId} />
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

export default async function ResumePage({ searchParams }: PageProps<"/resume">) {
  const params = await searchParams;
  const offerParam = params.offer;
  const offerId = typeof offerParam === "string" ? offerParam : "";
  const tab = params.tab === "letter" ? "letter" : "resume";
  const evidence = params.evidence === "1";

  return (
    <>
      <PageHeader
        title="Resume"
        subtitle="Every line comes from a verified fact. Anything else is removed and listed."
      />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading resume…</p>}>
        <ResumeBody offerId={offerId} tab={tab} evidence={evidence} />
      </Suspense>
    </>
  );
}

