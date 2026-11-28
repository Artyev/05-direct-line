// Jobs dashboard: ranked offers for the verified profile with role chips, filters, top-gap callout and pagination.
// Reads SQLite while rendering → connection() first; the segment has loading.tsx and error.tsx.
import { connection } from "next/server";
import Link from "next/link";
import { getProfile } from "@/lib/profile";
import { searchJobs } from "@/lib/jobs";
import { analyzeGaps, topGap } from "@/lib/gaps";
import {
  buildJobsHref,
  hasActiveFilters,
  isFamily,
  PAGE_SIZE,
  paginate,
  parseJobQuery,
  resolveLocationFilter,
} from "@/lib/job-filters";
import { describeFilters, familyLabel, OFFERS_SNAPSHOT } from "@/lib/job-display";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { NAV } from "@/components/nav";
import { FiltersForm } from "./filters-form";
import { JobTable } from "./job-table";
import { TopGapCallout } from "./top-gap-callout";

/** The "Explore skill" button only appears once the skill-gaps page is enabled in the nav. */
const SKILLS_HREF = NAV.some((item) => item.href === "/skills" && item.enabled) ? "/skills" : null;

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  await connection();
  const query = parseJobQuery(await searchParams);
  const profile = await getProfile();
  if (!profile) return null;

  const location = resolveLocationFilter(query);
  const search = await searchJobs(profile, {
    q: query.q ?? undefined,
    city: location.city ?? undefined,
    workMode: location.workMode ?? undefined,
    minScore: query.minScore ?? undefined,
    sort: query.sort,
  });

  const familyCounts = new Map<string, number>();
  for (const item of search.items) {
    if (item.family) familyCounts.set(item.family, (familyCounts.get(item.family) ?? 0) + 1);
  }

  const visible = query.family ? search.items.filter((item) => item.family === query.family) : search.items;
  const visibleIds = new Set(visible.map((item) => item.id));
  const gap = topGap(analyzeGaps(search.gapOffers.filter((offer) => visibleIds.has(offer.id)), profile));

  const pageInfo = paginate(visible.length, query.page);
  const pageItems = visible.slice(pageInfo.offset, pageInfo.offset + PAGE_SIZE);

  const cities = profile.prefs.cities;
  const locationText = cities.length > 0 ? `${cities.join(" or ")} or remote` : "Any location or remote";
  const roleText = profile.prefs.families.length === 0 ? " · no role filter, showing all roles" : "";
  const subtitle = `${locationText} · ${visible.length} jobs found${roleText}`;

  return (
    <div>
      <PageHeader
        title="Jobs"
        subtitle={subtitle}
        actions={<span className="text-sm text-slate-500">Offers snapshot · {OFFERS_SNAPSHOT}</span>}
      />

      {profile.skills.length === 0 ? (
        <Card className="mb-6 border-blue-200 bg-[#EEF3FE]">
          <p className="text-sm text-slate-700">Add or import your experience to get meaningful scores.</p>
          <LinkButton href="/onboarding?step=1" variant="secondary" className="mt-3">
            Add experience
          </LinkButton>
        </Card>
      ) : null}

      <nav aria-label="Role families" className="mb-6 flex flex-wrap gap-2">
        <FamilyChip
          href={buildJobsHref(query, { family: null, page: 1 })}
          active={query.family === null}
          label="All"
          count={search.total}
        />
        {profile.prefs.families.filter(isFamily).map((family) => (
          <FamilyChip
            key={family}
            href={buildJobsHref(query, { family, page: 1 })}
            active={query.family === family}
            label={familyLabel(family)}
            count={familyCounts.get(family) ?? 0}
          />
        ))}
      </nav>

      {gap ? <TopGapCallout gap={gap} total={visible.length} exploreHref={SKILLS_HREF} /> : null}

      <FiltersForm query={query} cities={cities} />

      {visible.length === 0 ? (
        <EmptyState
          title="No jobs match these filters"
          description={
            hasActiveFilters(query)
              ? `Active filters: ${describeFilters(query).join(", ")}.`
              : "No offer in the snapshot matches your search preferences."
          }
          actions={
            <LinkButton href="/jobs" variant="secondary">
              Clear filters
            </LinkButton>
          }
        />
      ) : (
        <>
          <JobTable items={pageItems} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
            <span>
              Showing {pageInfo.start}–{pageInfo.end} of {visible.length}
            </span>
            <div className="flex gap-2">
              {pageInfo.page > 1 ? (
                <Link
                  href={buildJobsHref(query, { page: pageInfo.page - 1 })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  Previous
                </Link>
              ) : null}
              {pageInfo.page < pageInfo.pageCount ? (
                <Link
                  href={buildJobsHref(query, { page: pageInfo.page + 1 })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  Next
                </Link>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function FamilyChip({
  href,
  active,
  label,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        active
          ? "border-blue-200 bg-blue-50 font-medium text-blue-700"
          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {label}
      <span className="font-mono text-xs text-slate-500">{count}</span>
    </Link>
  );
}
