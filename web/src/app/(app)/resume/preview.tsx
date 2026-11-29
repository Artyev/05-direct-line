// Preview card on /resume: the resume as it will be sent, with an optional evidence column (?evidence=1).
// Server component — receives the stored draft and the fact sources, renders no data access.
import type { ResumeDraft } from "@/lib/resume-draft";

export type EvidenceMap = Record<string, string>;

function Evidence({ label }: { label: string | undefined }) {
  if (!label) return null;
  return <span className="ml-2 text-xs text-slate-500">· {label}</span>;
}

export function Preview({
  draft,
  evidence,
  name,
  city,
  email,
}: {
  draft: ResumeDraft;
  evidence: EvidenceMap;
  name: string;
  city: string;
  email: string;
}) {
  return (
    <article className="space-y-5 text-sm text-slate-900">
      <header>
        <h2 className="text-xl font-semibold">{name}</h2>
        <p className="text-slate-700">{draft.headline}</p>
        <p className="text-slate-500">
          {city} · {email}
        </p>
      </header>

      <section>
        <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Professional summary</h3>
        <p className="mt-1">
          {draft.summary}
          <Evidence label={evidence["summary"]} />
        </p>
      </section>

      <section>
        <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Projects</h3>
        {draft.projects.map((project) => (
          <div key={project.factId} className="mt-2">
            <p className="font-medium">
              {project.name}
              {project.url ? (
                <a
                  href={project.url}
                  className="ml-2 text-xs font-normal text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-500"
                  target="_blank"
                  rel="noreferrer"
                >
                  {project.url}
                </a>
              ) : null}
              <Evidence label={evidence[project.factId]} />
            </p>
            <ul className="mt-1 list-disc pl-5">
              {project.bullets.map((bullet, index) => (
                <li key={`${project.factId}-${index}`}>
                  {bullet.text}
                  <Evidence label={evidence[bullet.factIds[0]]} />
                </li>
              ))}
            </ul>
          </div>
        ))}
        {draft.leftOutProjects && draft.leftOutProjects.length > 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            Left out for this job:{" "}
            {draft.leftOutProjects.map((project) => `${project.name} — ${project.reason}`).join("; ")}
          </p>
        ) : null}
      </section>

      <section>
        <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Skills</h3>
        <p className="mt-1">
          {draft.skills.map((skill, index) => (
            <span key={skill.factId}>
              {index > 0 ? ", " : ""}
              {/* Same as the PDF: no marker for partly verified skills; the tooltip explains the wording. */}
              <span title={skill.partial ? "Partly verified: the text says what you did, not more" : undefined}>
                {skill.name}
              </span>
              <Evidence label={evidence[skill.factId]} />
            </span>
          ))}
        </p>
      </section>
    </article>
  );
}
