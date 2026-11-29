// Which resume guidelines (Harvard, MIT, Europass) a draft follows, with the source page and quote of each.
// "Checked by code" ones hold for every draft; "AI" ones are what the model reported applying — not verified.
import { GUIDELINE_PAGES, guidelinesByIds, type GuidelineSource } from "@/lib/resume-guidelines";

const SOURCES = Object.keys(GUIDELINE_PAGES) as GuidelineSource[];

export function GuidelinesNote({ ids }: { ids: string[] | undefined }) {
  if (!ids || ids.length === 0) return null;
  const guidelines = guidelinesByIds(ids);
  if (guidelines.length === 0) return null;
  return (
    <details className="rounded-md border border-slate-200 p-3 text-sm text-slate-700">
      <summary className="cursor-pointer text-slate-900">
        Follows {guidelines.length} resume guidelines from{" "}
        {SOURCES.map((source, index) => (
          <span key={source}>
            {index > 0 ? (index === SOURCES.length - 1 ? " and " : ", ") : ""}
            <a href={GUIDELINE_PAGES[source].url} target="_blank" rel="noreferrer" className="text-blue-700 underline">
              {source}
            </a>
          </span>
        ))}
      </summary>
      <ul className="mt-2 space-y-2">
        {guidelines.map((guideline) => (
          <li key={guideline.id}>
            <p>
              {guideline.rule}{" "}
              <span className="text-xs text-slate-500">
                ({guideline.by === "code" ? "checked by code" : "applied by the AI, as it reports"})
              </span>
            </p>
            <p className="text-xs text-slate-500">
              <a href={guideline.url} target="_blank" rel="noreferrer" className="underline">
                {guideline.source}
              </a>
              : “{guideline.quote}”
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}
