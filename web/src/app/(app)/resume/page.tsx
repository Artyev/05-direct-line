// /resume?offer=<id> — the resume and cover letter tailored to one job, built from verified facts only.
// Opened from a job ("Tailor resume for this job") or from an application; it has no menu entry, and without a
// known job it sends the person to Jobs to pick one. The LLM drafts wording; code picks the facts and checkDraft
// removes every untraceable line.
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { findApplicationByOffer, listApplicationsWithEvents } from "@/lib/applications";
import { HISTORY_CAVEAT, nextDraftSuggestions, toHistoryItems } from "@/lib/next-draft";
import { listSnapshots } from "@/lib/snapshots";
import { formatDate } from "@/lib/format";
import { getJob } from "@/lib/jobs";
import { getProfile, listProjects } from "@/lib/profile";
import { buildFacts } from "@/lib/resume-facts";
import { getResume } from "@/lib/resumes";
import { Editor } from "./editor";
import { Preview, type EvidenceMap } from "./preview";
import { SendButton } from "./send-button";
import { GenerateForm } from "./generate-form";
import { GuidelinesNote } from "./guidelines-note";

/** "What to try next" from the student's own history (pitch slide 8), as a short tip next to Generate. */
async function HistoryAdvice() {
  const [applications, snapshots] = await Promise.all([listApplicationsWithEvents(), listSnapshots()]);
  const advice = nextDraftSuggestions(toHistoryItems(applications, snapshots)).filter(
    (suggestion) => suggestion.status === "advice",
  );
  if (advice.length === 0) return null;
  return (
    <div className="mt-4 border-t border-slate-200 pt-3 text-sm text-slate-600">
      <p className="font-medium text-slate-900">From your past applications</p>
      <ul className="mt-1 space-y-1">
        {advice.map((suggestion) => (
          <li key={suggestion.id}>
            {suggestion.text} <span className="text-xs text-slate-500">({suggestion.evidence})</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-slate-500">{HISTORY_CAVEAT}</p>
    </div>
  );
}

async function ResumeBody({ offerId, tab, evidence }: { offerId: string; tab: "resume" | "letter"; evidence: boolean }) {
  await connection();
  const profile = await getProfile();
  if (!profile) {
    return (
      <EmptyState
        title="Create your profile first"
        description="JobMaxxer needs your verified experience before it can draft a resume."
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

  // The resume is always for one job; a missing or unknown ?offer= goes back to the job list.
  const job = offerId ? await getJob(offerId, profile) : null;
  if (!job) redirect("/jobs");
  const selectedId = job.id;
  const stored = await getResume(selectedId);
  const projects = await listProjects();
  const sent = await findApplicationByOffer(selectedId);

  let evidenceMap: EvidenceMap = {};
  if (stored) {
    const { facts } = buildFacts(profile, projects, { requirements: job.requirements });
    evidenceMap = Object.fromEntries(facts.map((fact) => [fact.id, fact.source]));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Tailored for</p>
              <h2 className="text-lg font-semibold text-slate-900">{job.title}</h2>
              <p className="text-sm text-slate-600">
                {job.employer ?? "Employer not listed"}
                {job.score !== null ? ` · match ${job.score}` : ""} ·{" "}
                <Link href={`/jobs/${encodeURIComponent(job.id)}`} className="text-blue-700 underline">
                  View job
                </Link>
              </p>
            </div>
            <GenerateForm offerId={selectedId} hasDraft={stored !== null} />
          </div>
          <HistoryAdvice />
        </Card>

        {stored ? (
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Editor</h2>
              {stored.draft.generator === "template" ? (
                <span className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-700">Template draft (no AI), checked by code</span>
              ) : (
                <span className="rounded bg-blue-50 px-2 py-1 text-xs text-blue-700">Drafted by AI (GLM-5.3), checked by code</span>
              )}
            </div>
            {sent ? (
              <p className="mb-3 text-xs text-slate-500">
                Already sent. Edits here change your saved draft, not the copy JobBoard received.
              </p>
            ) : null}
            {/* Keyed on the save time so an AI edit or regeneration replaces stale textarea contents. */}
            <Editor key={stored.updatedAt} offerId={stored.offerId} draft={stored.draft} tab={tab} />
          </Card>
        ) : (
          <EmptyState
            title="No resume for this job yet"
            description="Click Generate resume. It takes a few seconds and uses only your verified facts."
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
                0 unverified claims · {tracedLines(stored.draft)} traced to your sources
              </p>
            ) : (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <p className="font-medium">
                  {stored.draft.removed.length === 1 ? "1 line" : `${stored.draft.removed.length} lines`} removed by the
                  claim check
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {stored.draft.removed.map((item, index) => (
                    <li key={index}>
                      “{item.text}” — {item.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <GuidelinesNote ids={stored.draft.guidelines} />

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
            <LinkButton href={`/api/resume/${encodeURIComponent(stored.offerId)}/pdf`} variant="secondary">
              Download PDF
            </LinkButton>
          </>
        ) : null}
      </div>
    </div>
  );
}

function tracedLines(draft: { projects: { bullets: unknown[] }[] }): string {
  const lines = draft.projects.reduce((sum, project) => sum + project.bullets.length, 0);
  return lines === 1 ? "1 line" : `${lines} lines`;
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
        title="Tailored resume"
        subtitle="Written from your verified facts. Skills you have not verified are removed and listed."
      />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading resume…</p>}>
        <ResumeBody offerId={offerId} tab={tab} evidence={evidence} />
      </Suspense>
    </>
  );
}

