// Right-hand detail panel on /applications — the application history as the pitch tells it:
// 1. What was sent (role, CV version, highlighted project, skills) → 2. What happened (events + matched emails)
// → 3. What to try next (suggestions from the student's own history, lib/next-draft.ts).
// Server component — receives everything as props, renders no data access.
import Link from "next/link";
import { describeSnapshot, type ApplicationSnapshot } from "@/lib/application-snapshot";
import type { ApplicationWithEvents } from "@/lib/applications";
import { formatDateTime } from "@/lib/format";
import type { InboxEmail } from "@/lib/inbox";
import { HISTORY_CAVEAT, type Suggestion } from "@/lib/next-draft";
import { EmailItem } from "./email-item";
import { SimulatedLabel, StatusIcon, statusLabel } from "./status-icon";

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`} className="mt-5">
      <h3 id={`step-${n}`} className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        {n}. {title}
      </h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

const LANGUAGE: Record<"sk" | "en", string> = { sk: "Slovak", en: "English" };

function WhatWasSent({ application, snapshot }: { application: ApplicationWithEvents; snapshot: ApplicationSnapshot | null }) {
  if (!snapshot) {
    return (
      <p className="text-sm text-slate-600">
        {application.title} · no snapshot recorded (sent before snapshots existed).
      </p>
    );
  }
  return (
    <div className="space-y-1 text-sm text-slate-700">
      <p>
        <span className="font-medium text-slate-900">{application.title}</span> · {describeSnapshot(snapshot)}
      </p>
      <p className="text-xs text-slate-500">
        Headline “{snapshot.headline}”
        {snapshot.letterLanguage ? ` · cover letter in ${LANGUAGE[snapshot.letterLanguage]}` : ""}
      </p>
    </div>
  );
}

function WhatHappened({ application, emails }: { application: ApplicationWithEvents; emails: InboxEmail[] }) {
  return (
    <>
      <ol className="space-y-3">
        {application.events.map((event) => (
          <li key={event.id} className="relative pl-5">
            <span aria-hidden className="absolute top-1.5 left-0 size-2 rounded-full bg-blue-500" />
            <p className="text-sm font-medium text-slate-900">
              {event.title} {event.simulated ? <SimulatedLabel /> : null}
            </p>
            <p className="text-xs text-slate-500">{formatDateTime(event.at)}</p>
            {event.body ? <p className="mt-1 text-sm text-slate-700">{event.body}</p> : null}
            {event.status ? <p className="mt-1 text-xs text-slate-500">Status: {statusLabel(event.status)}</p> : null}
          </li>
        ))}
      </ol>
      {emails.length > 0 ? (
        <div className="mt-3 space-y-2">
          <p className="text-xs font-medium text-slate-600">Matched emails ({emails.length})</p>
          {emails.map((email) => (
            <EmailItem key={email.id} email={email} receivedLabel={formatDateTime(email.receivedAt)} />
          ))}
        </div>
      ) : null}
    </>
  );
}

const STATUS_STYLE: Record<Suggestion["status"], string> = {
  advice: "border-green-200 bg-green-50",
  "no-difference": "border-slate-200 bg-slate-50",
  "not-enough": "border-slate-200 bg-white",
};

export function WhatToTryNext({ suggestions }: { suggestions: Suggestion[] }) {
  if (suggestions.length === 0) {
    return <p className="text-sm text-slate-600">Send a few applications first — suggestions come from your own history.</p>;
  }
  return (
    <>
      <ul className="space-y-2">
        {suggestions.map((suggestion) => (
          <li key={suggestion.id} className={`rounded-md border p-2 text-sm ${STATUS_STYLE[suggestion.status]}`}>
            <p className="text-xs font-medium text-slate-500">{suggestion.topic}</p>
            <p className="text-slate-900">{suggestion.text}</p>
            <p className="mt-1 font-mono text-xs text-slate-600">{suggestion.evidence}</p>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-500">{HISTORY_CAVEAT}</p>
    </>
  );
}

export function ApplicationPanel({
  application,
  snapshot,
  emails,
  suggestions,
}: {
  application: ApplicationWithEvents;
  snapshot: ApplicationSnapshot | null;
  emails: InboxEmail[];
  suggestions: Suggestion[];
}) {
  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-xs text-slate-500">{application.employer ?? "Employer not listed"}</p>
      <h2 className="mt-1 text-lg font-semibold text-slate-900">{application.title}</h2>
      <p className="mt-2 text-sm">
        <StatusIcon status={application.status} />
      </p>

      <Step n={1} title="What was sent">
        <WhatWasSent application={application} snapshot={snapshot} />
      </Step>
      <Step n={2} title="What happened">
        <WhatHappened application={application} emails={emails} />
      </Step>
      <Step n={3} title="What to try next">
        <WhatToTryNext suggestions={suggestions} />
      </Step>

      <div className="mt-5 flex flex-col gap-2 text-sm">
        <Link
          href={`/resume?offer=${encodeURIComponent(application.offerId)}`}
          className="text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          View resume
        </Link>
        {application.boardApplicationId !== null ? (
          <Link
            href={`/board/applications/${application.boardApplicationId}`}
            className="text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Open in JobBoard
          </Link>
        ) : null}
      </div>
    </aside>
  );
}
