// /applications — track what Direct Line sent to JobBoard: the SIMULATED demo inbox with the email matcher,
// the 3-step history panel (what was sent → what happened → what to try next) and the opt-in SIMULATED cohort.
// Reads happen inside a Suspense-wrapped async component (Cache Components); no SQL in this file.
import { Suspense } from "react";
import { connection } from "next/server";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import {
  APPLICATION_STATUSES,
  countsByStatus,
  listApplications,
  listApplicationsWithEvents,
  type ApplicationStatus,
} from "@/lib/applications";
import { planInbox } from "@/lib/email-match";
import { formatDateTime } from "@/lib/format";
import { listInboxEmails } from "@/lib/inbox";
import { searchJobs } from "@/lib/jobs";
import { nextDraftSuggestions, toHistoryItems } from "@/lib/next-draft";
import { getProfile } from "@/lib/profile";
import { readSettings } from "@/lib/settings";
import { listSnapshots } from "@/lib/snapshots";
import { ApplicationPanel } from "./application-panel";
import { ApplicationTable } from "./application-table";
import { AutoModeCard } from "./auto-mode-card";
import { CohortCard } from "./cohort-card";
import { InboxBar } from "./inbox-bar";
import { InboxReview, type ConfirmEntry } from "./inbox-review";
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
  const [rows, counts, all, snapshots, emails, settings, profile] = await Promise.all([
    listApplications({ status, q }),
    countsByStatus(),
    listApplicationsWithEvents(),
    listSnapshots(),
    listInboxEmails(),
    readSettings(),
    getProfile(),
  ]);

  let autoCandidates: { id: string; title: string; score: number | null }[] = [];
  if (profile?.prefs.sendMode === "auto") {
    const search = await searchJobs(profile);
    const sentOffers = new Set(all.map((row) => row.offerId));
    autoCandidates = search.items
      .filter((job) => (job.score ?? -1) >= profile.prefs.autoThreshold && !sentOffers.has(job.id))
      .map((job) => ({ id: job.id, title: job.title, score: job.score }));
  }

  const connected = settings.email_connected === "1";
  const byId = new Map(all.map((application) => [application.id, application]));
  const plan = planInbox(emails, all);
  const confirm: ConfirmEntry[] = plan.confirm.map(({ email, match }) => ({
    email,
    match,
    candidates: match.candidateIds.flatMap((id) => {
      const application = byId.get(id);
      return application ? [{ id, label: `${application.title} · ${application.employer ?? "employer not listed"}` }] : [];
    }),
  }));
  const unrelated = plan.unrelated.map((entry) => entry.email);

  // Default to the first row so the history story is visible without a click.
  const shownId = selectedId ?? rows[0]?.id ?? null;
  const selected = shownId !== null ? (byId.get(shownId) ?? null) : null;
  const suggestions = nextDraftSuggestions(toHistoryItems(all, snapshots));

  return (
    <div className="space-y-6">
      <InboxBar
        connected={connected}
        lastSynced={settings.email_synced_at ? formatDateTime(settings.email_synced_at) : null}
        simulateButton={<SimulateButton />}
      />

      {connected || emails.length > 0 ? <InboxReview confirm={confirm} unrelated={unrelated} /> : null}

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
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <ApplicationTable rows={rows} selectedId={shownId} status={status ?? ""} q={q} />
          {selected ? (
            <ApplicationPanel
              application={selected}
              snapshot={snapshots.find((snapshot) => snapshot.applicationId === selected.id) ?? null}
              emails={emails.filter((email) => email.applicationId === selected.id)}
              suggestions={suggestions}
            />
          ) : null}
        </div>
      )}

      <CohortCard optedIn={settings.cohort_opt_in === "1"} />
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
      <PageHeader title="Applications" subtitle="What was sent, what happened, and what to try next." />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading applications…</p>}>
        <ApplicationsBody status={status} q={q} selectedId={selectedId} />
      </Suspense>
    </>
  );
}

