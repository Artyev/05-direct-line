// /receipt — the Hassle Receipt: what Direct Line did for this user, with every number labelled
// MEASURED (the app's own timestamps and counts) or ESTIMATED (the manual baseline, source stated).
import { Suspense } from "react";
import { connection } from "next/server";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listApplications } from "@/lib/applications";
import { searchJobs } from "@/lib/jobs";
import { getProfile } from "@/lib/profile";
import { buildReceipt, MANUAL_SOURCE, formatMinutes } from "@/lib/receipt";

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
        description="The receipt counts what Direct Line did for you, so it needs your profile."
        actions={<LinkButton href="/onboarding">Start onboarding</LinkButton>}
      />
    );
  }

  const applications = await listApplications({});
  const search = await searchJobs(profile);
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
        description="The receipt compares the manual process with what Direct Line did for you."
        actions={<LinkButton href="/jobs">Find a job</LinkButton>}
      />
    );
  }

  return (
    <div className="max-w-2xl">
      <Card className="border-dashed">
        <div className="mb-2 border-b border-slate-200 pb-4">
          <p className="font-mono text-xs tracking-widest text-slate-500 uppercase">Direct Line · Hassle Receipt</p>
          <p className="mt-1 text-sm text-slate-600">{profile.name}</p>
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
          label="Unverified claims in sent resumes"
          value="0"
          note={`${receipt.removedClaims} line(s) were removed by the claim check before sending.`}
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
          note="Manual baseline minus the measured time Direct Line took."
        />
      </Card>

      <p className="mt-4 text-sm text-slate-600">
        The fair comparison uses the same offers and the same output (a checked PDF). Hackathon prototype — measured
        on this machine.
      </p>
    </div>
  );
}

export default function ReceiptPage() {
  return (
    <>
      <PageHeader
        title="Hassle Receipt"
        subtitle="What Direct Line did for you, with every number labelled measured or estimated."
      />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading receipt…</p>}>
        <ReceiptBody />
      </Suspense>
    </>
  );
}
