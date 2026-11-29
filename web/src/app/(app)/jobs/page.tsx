// Jobs: ranked offers for the verified profile. Header → daily search line → role chips → search → one-line tip →
// table. The saved search (roles, cities, salary…) is edited in /preferences, linked from the header.
// Reads SQLite while rendering → connection() first; the segment has loading.tsx and error.tsx.
import { connection } from "next/server";
import Link from "next/link";
import { getProfile } from "@/lib/profile";
import { searchJobs } from "@/lib/jobs";
import { listApplications } from "@/lib/applications";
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
import { describeFilters, familyLabel } from "@/lib/job-display";
import { SlidersIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { FiltersForm } from "./filters-form";
import { JobTable } from "./job-table";
import { TopGapCallout } from "./top-gap-callout";
import { DailySearchBar } from "./daily-search-bar";

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  await connection();
  const query = parseJobQuery(await searchParams);
  const [profile, applications] = await Promise.all([getProfile(), listApplications()]);
  if (!profile) {
    return (
      <EmptyState
        title="No profile yet"
        description="Create a profile and add your experience; jobs are ranked against it."
        actions={<LinkButton href="/onboarding">Set up your profile</LinkButton>}
      />
    );
  }
  const appliedIds = new Set(applications.map((application) => application.offerId));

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
  const gap = topGap(
    analyzeGaps(
      search.gapOffers.filter((offer) => visibleIds.has(offer.id)),
      profile,
    ),
  );

  const pageInfo = paginate(visible.length, query.page);
  const pageItems = visible.slice(pageInfo.offset, pageInfo.offset + PAGE_SIZE);

  const cities = profile.prefs.cities;
  const locationText = cities.length > 0 ? `${cities.join(" or ")} or remote` : "any location";
  const families = profile.prefs.families.length;
  const roleText = query.family
    ? familyLabel(query.family)
    : families === 0
      ? "all roles"
      : `${families} ${families === 1 ? "role" : "roles"}`;
  const subtitle = `${visible.length} ${visible.length === 1 ? "job" : "jobs"} for ${roleText} in ${locationText}, best match first`;

  return (
    <div>
      <PageHeader
        title="Jobs"
        subtitle={subtitle}
        actions={
          <LinkButton href="/preferences" variant="secondary">
            <SlidersIcon size={16} />
            Edit preferences
          </LinkButton>
        }
      />

      {profile.skills.length === 0 ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-slate-700">
          <p>No verified skills yet, so every match is low. Add your experience first.</p>
          <LinkButton href="/integrations">Add experience</LinkButton>
        </div>
      ) : null}

      <DailySearchBar />

      {profile.prefs.families.length > 1 ? (
        <nav aria-label="Role families" className="mb-4 flex flex-wrap gap-2">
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
      ) : null}

      <FiltersForm query={query} cities={cities} />

      {gap ? <TopGapCallout gap={gap} total={visible.length} /> : null}

      {visible.length === 0 ? (
        <EmptyState
          title="No jobs match these filters"
          description={
            hasActiveFilters(query)
              ? `Active filters: ${describeFilters(query).join(", ")}.`
              : "No offer in the snapshot matches your preferences. Widen them to see more jobs."
          }
          actions={
            hasActiveFilters(query) ? (
              <LinkButton href="/jobs" variant="secondary">
                Clear filters
              </LinkButton>
            ) : (
              <LinkButton href="/preferences" variant="secondary">
                Edit preferences
              </LinkButton>
            )
          }
        />
      ) : (
        <>
          <JobTable items={pageItems} appliedIds={appliedIds} />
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

function FamilyChip({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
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
      <span className="text-xs tabular-nums text-slate-500">{count}</span>
    </Link>
  );
}
