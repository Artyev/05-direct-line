// Job detail: one primary action (tailor a resume, or open the application if one was sent), the reality check,
// requirements with the offer's own words as evidence, the match score with its reasons, and the offer text
// folded away. Reads SQLite while rendering → connection() first; unknown ids land in not-found.tsx.
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findApplicationByOffer } from "@/lib/applications";
import { formatDate } from "@/lib/format";
import { getJob } from "@/lib/jobs";
import { formatSalary, isQuotedEvidence, languageRows, visibleFlags, workModeLabel } from "@/lib/job-display";
import type { ReqMatch } from "@/lib/matching";
import { getProfile } from "@/lib/profile";
import { AlertCircleIcon, InfoIcon } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";

export default async function JobDetailPage({ params }: PageProps<"/jobs/[id]">) {
  await connection();
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) notFound();
  const job = await getJob(id, profile);
  if (!job) notFound();
  const application = await findApplicationByOffer(job.id);

  const flags = visibleFlags(job.flags);
  const musts = job.requirements.filter((match) => match.requirement.requirement === "must");
  const nices = job.requirements.filter((match) => match.requirement.requirement === "nice");
  const languages = languageRows(job.languageMatches, job.languages);
  const sections = Object.entries(job.sections);
  const facts = [
    job.employer ?? "Employer not listed",
    job.city ?? "Location not listed",
    workModeLabel(job.work_mode),
    formatSalary(job.salary_text, "Salary not listed"),
  ].filter(Boolean);
  const resumeHref = `/resume?offer=${encodeURIComponent(job.id)}`;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[32px] leading-tight font-bold text-slate-900 md:text-[40px]">{job.title}</h1>
          <p className="mt-2 text-base text-slate-600">{facts.join(" · ")}</p>
          <p className="mt-1 text-xs text-slate-500">
            Posted {formatDate(job.date_posted) || "on an unknown date"} on profesia.sk
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {application ? (
            <>
              <LinkButton href={`/applications?id=${application.id}`}>View application</LinkButton>
              <LinkButton href={resumeHref} variant="secondary">
                Open resume
              </LinkButton>
            </>
          ) : (
            <LinkButton href={resumeHref}>Tailor resume for this job</LinkButton>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          {flags.length > 0 ? (
            <Card className="border-amber-200 bg-amber-50">
              <h2 className="text-lg font-semibold text-slate-900">Reality check</h2>
              <ul className="mt-3 space-y-3">
                {flags.map((flag, index) => (
                  <li key={`${flag.flag}-${index}`} className="flex gap-3">
                    <span className={`mt-0.5 shrink-0 ${flag.severity === "warning" ? "text-amber-700" : "text-slate-500"}`}>
                      {flag.severity === "warning" ? <AlertCircleIcon size={18} /> : <InfoIcon size={18} />}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{flag.message}</p>
                      {flag.evidence ? (
                        <p className="mt-1 text-sm text-slate-600">
                          {isQuotedEvidence(flag) ? `Offer says: “${flag.evidence}”` : flag.evidence}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-slate-600">
                Compared with 1 018 IT offers (measured). A flag never hides a job; you decide.
              </p>
            </Card>
          ) : null}

          <Card>
            <h2 className="text-lg font-semibold text-slate-900">Requirements</h2>
            {job.requirements.length === 0 && languages.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">This listing names no concrete requirements.</p>
            ) : (
              <>
                <RequirementList title="Must have" rows={musts} />
                <RequirementList title="Nice to have" rows={nices} />
                {languages.length > 0 ? (
                  <section className="mt-5">
                    <h3 className="text-sm font-semibold text-slate-900">Languages</h3>
                    <ul className="mt-1 divide-y divide-slate-200">
                      {languages.map((row) => (
                        <li key={row.name} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                          <span className="text-sm text-slate-900">
                            {row.name}
                            {row.level ? ` · ${row.level}` : ""}
                          </span>
                          <StatusBadge status={row.status} />
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
            )}
          </Card>

          <Card>
            <details>
              <summary className="cursor-pointer text-lg font-semibold text-slate-900">Full job description</summary>
              {sections.length > 0 ? (
                <div className="mt-3 space-y-4">
                  {sections.map(([heading, text]) => (
                    <section key={heading}>
                      <h3 className="text-sm font-semibold text-slate-900">{heading}</h3>
                      <p className="mt-1 max-w-[70ch] whitespace-pre-line text-sm leading-relaxed text-slate-700">{text}</p>
                    </section>
                  ))}
                </div>
              ) : job.description_text ? (
                <p className="mt-3 max-w-[70ch] whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {job.description_text}
                </p>
              ) : (
                <p className="mt-3 text-sm text-slate-600">No description was captured for this offer.</p>
              )}
            </details>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <h2 className="text-sm font-medium text-slate-600">Match</h2>
            {job.score === null ? (
              <p className="mt-2 text-sm text-slate-600">No score: the listing names too few requirements.</p>
            ) : (
              <>
                <p className="mt-1 text-4xl font-bold tabular-nums text-blue-700">
                  {job.score}
                  <span className="ml-1 text-sm font-normal text-slate-500">of 100</span>
                </p>
                <ul className="mt-3 space-y-1 text-sm text-slate-700">
                  {job.summary.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-slate-500">
                  Fixed rules, no AI: must-haves count three times, nice-to-haves once; a partly verified skill
                  counts half, one still to review a quarter.
                </p>
              </>
            )}
          </Card>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {job.source_url ? (
              <a href={job.source_url} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline-offset-2 hover:underline">
                Original listing
              </a>
            ) : null}
            <Link href={`/board/offers/${job.id}`} className="text-blue-700 underline-offset-2 hover:underline">
              On JobBoard (simulated)
            </Link>
          </p>
        </aside>
      </div>
    </div>
  );
}

/** Requirements of one level. The offer's own words are shown once: a quote repeated for several skills is not. */
function RequirementList({ title, rows }: { title: string; rows: ReqMatch[] }) {
  if (rows.length === 0) return null;
  const shown = new Set<string>();
  return (
    <section className="mt-5">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <ul className="mt-1 divide-y divide-slate-200">
        {rows.map((match) => {
          const quote = match.requirement.evidence.trim();
          const showQuote = quote !== "" && !shown.has(quote);
          if (showQuote) shown.add(quote);
          return (
            <li key={match.requirement.name} className="py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-900">{match.requirement.name}</span>
                <StatusBadge status={match.status} />
              </div>
              {showQuote ? <p className="mt-1 text-xs text-slate-500">Offer says: “{quote}”</p> : null}
              {match.via ? <p className="mt-0.5 text-xs text-slate-500">Covered by {match.via}</p> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
