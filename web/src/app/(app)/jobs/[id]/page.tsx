// Job detail: reality check, requirements with verbatim evidence, match score and the offer text.
// Reads SQLite while rendering → connection() first; unknown ids land in not-found.tsx.
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getJob } from "@/lib/jobs";
import { getProfile } from "@/lib/profile";
import { formatDate } from "@/lib/format";
import { familyLabel, formatSalary, languageRows, visibleFlags, workModeLabel } from "@/lib/job-display";
import type { ReqMatch } from "@/lib/matching";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonClassName } from "@/components/ui/button";
import { AlertCircleIcon, CheckIcon, ClockIcon, InfoIcon, MinusIcon } from "@/components/icons";

export default async function JobDetailPage({ params }: PageProps<"/jobs/[id]">) {
  await connection();
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) return null;
  const job = await getJob(id, profile);
  if (!job) notFound();

  const flags = visibleFlags(job.flags);
  const musts = job.requirements.filter((match) => match.requirement.requirement === "must");
  const nices = job.requirements.filter((match) => match.requirement.requirement === "nice");
  const languages = languageRows(job.languageMatches, job.languages);
  const sections = Object.entries(job.sections);
  const initial = (job.employer ?? job.title).trim().charAt(0).toUpperCase() || "?";
  const meta = [
    job.city ?? "Location not listed",
    workModeLabel(job.work_mode) ?? "Work model not listed",
    job.employment_type ?? "Employment type not listed",
  ].join(" · ");

  return (
    <div>
      <Link
        href="/jobs"
        className="text-sm text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        ← Back to jobs
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded bg-blue-50 font-mono text-base font-semibold text-blue-700"
            >
              {initial}
            </span>
            <div>
              <p className="font-medium text-slate-900">{job.employer ?? "Employer not listed"}</p>
              <p className="text-xs text-slate-500">
                Profesia.sk · posted {formatDate(job.date_posted) || "date not listed"}
              </p>
            </div>
          </div>
          <h1 className="mt-4 text-[40px] leading-tight font-bold text-slate-900">{job.title}</h1>
          <p className="mt-2 text-base text-slate-600">{meta}</p>
          <p className="mt-1 font-mono text-sm text-slate-700">
            {formatSalary(job.salary_text, "Salary not listed")}
          </p>
          <p className="mt-1 text-xs text-slate-500">Role family: {familyLabel(job.family)}</p>
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          {job.source_url ? (
            <a
              href={job.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassName("secondary")}
            >
              View original listing
            </a>
          ) : null}
          <Link href={`/board/offers/${job.id}`} className={buttonClassName("secondary")}>
            Open in JobBoard
          </Link>
        </div>
      </div>

      {flags.length > 0 ? (
        <Card className="mt-6 border-amber-200 bg-amber-50">
          <h2 className="text-lg font-semibold text-slate-900">Reality check</h2>
          <p className="mt-1 text-xs text-slate-500">
            Checked against 1 018 IT offers on Profesia.sk · measured
          </p>
          <ul className="mt-4 space-y-3">
            {flags.map((flag, index) => (
              <li key={`${flag.flag}-${index}`} className="flex gap-3">
                <span
                  className={`mt-0.5 shrink-0 ${flag.severity === "warning" ? "text-amber-700" : "text-slate-500"}`}
                >
                  {flag.severity === "warning" ? <AlertCircleIcon size={18} /> : <InfoIcon size={18} />}
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-900">{flag.message}</p>
                  {flag.evidence ? (
                    <p className="mt-1 text-sm text-slate-500">“{flag.evidence}”</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-amber-200 pt-3 text-xs text-slate-600">
            Flags never hide a job. You decide whether to apply.
          </p>
        </Card>
      ) : null}

      <Card className="mt-6">
        <h2 className="text-lg font-semibold text-slate-900">Requirements</h2>
        {job.requirements.length === 0 && languages.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">This listing names no concrete requirements.</p>
        ) : (
          <>
            <RequirementList title="Must have" rows={musts} />
            <RequirementList title="Nice to have" rows={nices} />
            {languages.length > 0 ? (
              <section className="mt-6">
                <h3 className="text-sm font-semibold text-slate-900">Languages</h3>
                <ul className="mt-2 divide-y divide-slate-200">
                  {languages.map((row) => (
                    <li
                      key={row.name}
                      className="flex flex-wrap items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">
                          {row.name}
                          {row.level ? ` · ${row.level}` : ""}
                        </p>
                        {row.via ? <p className="mt-1 text-xs text-slate-500">via {row.via}</p> : null}
                      </div>
                      <StatusBadge status={row.status} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </Card>

      <Card className="mt-6">
        <h2 className="text-lg font-semibold text-slate-900">Match score</h2>
        {job.score === null ? (
          <p className="mt-2 text-sm text-slate-600">
            Not enough data to score — this listing names no concrete requirements.
          </p>
        ) : (
          <>
            <p className="mt-2 flex items-baseline gap-1">
              <span className="font-mono text-4xl font-semibold text-blue-700">{job.score}</span>
              <span className="text-sm text-slate-500">/100</span>
            </p>
            <div
              className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200"
              role="img"
              aria-label={`Match score ${job.score} of 100`}
            >
              <div className="h-full rounded-full bg-blue-700" style={{ width: `${job.score}%` }} />
            </div>
            <ul className="mt-4 space-y-2">
              {job.summary.map((line) => (
                <li key={line} className="flex items-start gap-2 text-sm text-slate-700">
                  <SummaryIcon line={line} />
                  {line}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card className="mt-6">
        <h2 className="text-lg font-semibold text-slate-900">About the role</h2>
        {sections.length > 0 ? (
          <div className="mt-3 space-y-4">
            {sections.map(([heading, text]) => (
              <section key={heading}>
                <h3 className="text-sm font-semibold text-slate-900">{heading}</h3>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{text}</p>
              </section>
            ))}
          </div>
        ) : job.description_text ? (
          <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{job.description_text}</p>
        ) : (
          <p className="mt-3 text-sm text-slate-600">No description was captured for this offer.</p>
        )}
      </Card>
    </div>
  );
}

function RequirementList({ title, rows }: { title: string; rows: ReqMatch[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="mt-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <ul className="mt-2 divide-y divide-slate-200">
        {rows.map((row) => (
          <li
            key={row.requirement.name}
            className="flex flex-wrap items-start justify-between gap-3 py-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900">{row.requirement.name}</p>
              {row.requirement.evidence ? (
                <blockquote className="mt-1 border-l-2 border-slate-200 pl-3 text-sm text-slate-500">
                  “{row.requirement.evidence}”
                </blockquote>
              ) : null}
              {row.via ? <p className="mt-1 text-xs text-slate-500">via {row.via}</p> : null}
            </div>
            <StatusBadge status={row.status} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Icon that matches the kind of statement produced by matching.ts. */
function SummaryIcon({ line }: { line: string }) {
  if (line.startsWith("Missing") || line.startsWith("You marked")) {
    return <MinusIcon size={16} className="mt-0.5 shrink-0 text-red-700" />;
  }
  if (line.includes("verification")) {
    return <ClockIcon size={16} className="mt-0.5 shrink-0 text-slate-500" />;
  }
  if (line.includes("partially")) {
    return <AlertCircleIcon size={16} className="mt-0.5 shrink-0 text-amber-700" />;
  }
  return <CheckIcon size={16} className="mt-0.5 shrink-0 text-green-700" />;
}
