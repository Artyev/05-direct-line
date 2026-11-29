// /receipt — the Hassle Receipt: what JobMaxxer did for this user, with every number labelled
// MEASURED (the app's own timestamps and counts) or ESTIMATED (the manual baseline, source stated).
import { DEMO_EMAIL } from "@/lib/demo-profile";
import { Suspense } from "react";
import { connection } from "next/server";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listApplications } from "@/lib/applications";
import { recheckSentResumes } from "@/lib/claim-recheck";
import { searchJobs } from "@/lib/jobs";
import { getProfile } from "@/lib/profile";
import { buildReceipt, MANUAL_SOURCE, SEARCH_CONTEXT, formatMinutes } from "@/lib/receipt";

type NumberKind = "Measured" | "Estimated";

function ReceiptRow({
  label,
  value,
  note,
  kind,
}: {
  label: string;
  value: string;
  note?: string;
  kind: NumberKind;
}) {
  return (
    <div className="flex items-start justify-between gap-6 border-b border-dashed border-slate-200 py-3 last:border-b-0">
      <div>
        <p className="text-sm text-slate-900">{label}</p>
        {note ? <p className="mt-1 text-xs text-slate-500">{note}</p> : null}
      </div>
      <div className="shrink-0 text-right">
        <p className="font-mono text-lg text-slate-900">{value}</p>
        <p className={`mt-1 text-xs ${kind === "Measured" ? "text-green-700" : "text-amber-700"}`}>{kind}</p>
      </div>
    </div>
  );
}

async function ReceiptBody() {
  await connection();
  const profile = await getProfile();
  if (!profile) {
    return (
      <EmptyState
        title="Create your profile first"
        description="The receipt counts what JobMaxxer did for you, so it needs your profile."
        actions={<LinkButton href="/onboarding">Start onboarding</LinkButton>}
      />
    );
  }

  const applications = await listApplications({});
  const [search, recheck] = await Promise.all([
    searchJobs(profile),
    recheckSentResumes(applications.map((application) => application.offerId)),
  ]);
  const receipt = buildReceipt({
    applications: applications.map((application) => ({
      resumeGeneratedAt: application.resumeGeneratedAt,
      sentAt: application.sentAt,
      removedClaims: application.removedClaims,
    })),
    offersScreened: search.total,
    skillsVerified: profile.skills.filter((skill) => skill.status === "verified").length,
  });

  if (receipt.empty) {
    return (
      <EmptyState
        title="Send an application to see your receipt"
        description="The receipt compares the manual process with what JobMaxxer did for you."
        actions={<LinkButton href="/jobs">Find a job</LinkButton>}
      />
    );
  }

  return (
    <div className="max-w-2xl">
      <Card className="border-dashed">
        <div className="mb-2 border-b border-slate-200 pb-4">
          <p className="font-mono text-xs tracking-widest text-slate-500 uppercase">JobMaxxer · Hassle Receipt</p>
          <p className="mt-1 text-sm text-slate-600">{profile.name}</p>
          {profile.email === DEMO_EMAIL ? (
            <p className="mt-2 text-xs text-amber-700">
              Demo data: the history behind these numbers is SIMULATED (synthetic dates). Numbers from your own
              applications are measured the same way.
            </p>
          ) : null}
        </div>

        <ReceiptRow kind="Measured" label="Applications sent" value={String(receipt.applications)} />
        <ReceiptRow
          kind="Measured"
          label="Median time from resume generated to sent"
          value={formatMinutes(receipt.medianMinutes)}
          note="Taken from the app's own timestamps for each application."
        />
        <ReceiptRow
          kind="Measured"
          label="Unverified claims left in sent resumes"
          value={recheck.checked > 0 ? String(recheck.left) : "—"}
          note={
            recheck.checked > 0
              ? `Re-checked now by code in ${recheck.checked} sent resume(s); ${receipt.removedClaims} line(s) were removed before sending.`
              : "No stored resume to re-check yet."
          }
        />
        <ReceiptRow
          kind="Measured"
          label="Offers screened"
          value={String(receipt.offersScreened)}
          note="Size of your current search."
        />
        <ReceiptRow kind="Measured" label="Skills verified" value={String(receipt.skillsVerified)} />
        <ReceiptRow
          kind="Estimated"
          label="Manual baseline"
          value={`${receipt.manualMinutesMin}–${receipt.manualMinutesMax} min`}
          note={MANUAL_SOURCE}
        />
        <ReceiptRow
          kind="Estimated"
          label="Time saved"
          value={`${receipt.savedMinutesMin}–${receipt.savedMinutesMax} min`}
          note="Manual baseline minus the measured time JobMaxxer took."
        />
      </Card>

      <p className="mt-4 text-sm text-slate-600">
        The fair comparison uses the same offers and the same output (a checked PDF). Hackathon prototype — measured
        on this machine.
      </p>
    </div>
  );
}

/** "The work adds up" — the context figures from the pitch deck (slide 3), each labelled with its kind and source. */
function SearchContext() {
  return (
    <section aria-labelledby="search-context" className="mb-8">
      <h2 id="search-context" className="eyebrow mb-3">
        The repeated work of a job search
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {SEARCH_CONTEXT.map((figure) => (
          <Card key={figure.label}>
            <p className="text-sm font-medium text-slate-900">{figure.label}</p>
            <p className="mt-3 text-3xl font-semibold text-blue-700">{figure.value}</p>
            <p className="text-sm text-slate-600">{figure.caption}</p>
            <p className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-500">
              <span className="font-medium text-amber-700">{figure.kind}</span> · {figure.source}
            </p>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default function ReceiptPage() {
  return (
    <>
      <PageHeader
        title="Hassle Receipt"
        subtitle="What JobMaxxer did for you, with every number labelled measured or estimated."
      />
      <SearchContext />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading receipt…</p>}>
        <ReceiptBody />
      </Suspense>
    </>
  );
}
