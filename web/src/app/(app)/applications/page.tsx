// /applications — track what Direct Line sent to JobBoard, with SIMULATED employer replies.
// Reads happen inside a Suspense-wrapped async component (Cache Components); no SQL in this file.
import { Suspense } from "react";
import { connection } from "next/server";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import {
  APPLICATION_STATUSES,
  countsByStatus,
  getApplication,
  listApplications,
  type ApplicationStatus,
} from "@/lib/applications";
import { searchJobs } from "@/lib/jobs";
import { getProfile } from "@/lib/profile";
import { ApplicationPanel, ApplicationTable } from "./application-table";
import { AutoModeCard } from "./auto-mode-card";
import { SearchForm } from "./search-form";
import { SimulateButton } from "./simulate-button";
import { StatusTabs } from "./status-tabs";

const asStatus = (value: string | undefined): ApplicationStatus | undefined =>
  value && APPLICATION_STATUSES.includes(value as ApplicationStatus) ? (value as ApplicationStatus) : undefined;

async function ApplicationsBody({
  status,
  q,
  selectedId,
}: {
  status: ApplicationStatus | undefined;
  q: string;
  selectedId: number | null;
}) {
  await connection();
  const [rows, counts, selected, profile] = await Promise.all([
    listApplications({ status, q }),
    countsByStatus(),
    selectedId !== null ? getApplication(selectedId) : Promise.resolve(null),
    getProfile(),
  ]);

  let autoCandidates: { id: string; title: string; score: number | null }[] = [];
  if (profile?.prefs.sendMode === "auto") {
    const search = await searchJobs(profile);
    const sentOffers = new Set((await listApplications()).map((row) => row.offerId));
    autoCandidates = search.items
      .filter((job) => (job.score ?? -1) >= profile.prefs.autoThreshold && !sentOffers.has(job.id))
      .map((job) => ({ id: job.id, title: job.title, score: job.score }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
        <p>
          Email inbox not connected · employer replies below are <strong>SIMULATED</strong> for the demo
        </p>
        <SimulateButton />
      </div>

      {profile ? (
        <AutoModeCard
          enabled={profile.prefs.sendMode === "auto"}
          threshold={profile.prefs.autoThreshold}
          candidates={autoCandidates}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusTabs counts={counts} active={status ?? "all"} q={q} />
        <SearchForm q={q} status={status ?? ""} />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Approve a resume on the Resume page and it will appear here."
          actions={<LinkButton href="/jobs">Find a job</LinkButton>}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <ApplicationTable rows={rows} selectedId={selectedId} status={status ?? ""} q={q} />
          {selected ? <ApplicationPanel application={selected} /> : null}
        </div>
      )}
    </div>
  );
}

export default async function ApplicationsPage({ searchParams }: PageProps<"/applications">) {
  const params = await searchParams;
  const status = asStatus(typeof params.status === "string" ? params.status : undefined);
  const q = typeof params.q === "string" ? params.q : "";
  const idParam = typeof params.id === "string" ? Number.parseInt(params.id, 10) : Number.NaN;
  const selectedId = Number.isInteger(idParam) && idParam > 0 ? idParam : null;

  return (
    <>
      <PageHeader title="Applications" subtitle="Track your applications and employer replies." />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading applications…</p>}>
        <ApplicationsBody status={status} q={q} selectedId={selectedId} />
      </Suspense>
    </>
  );
}

