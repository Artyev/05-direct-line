// Skill gaps: which unverified skill unlocks the most offers in the current search.
// Numbers come from gaps.ts over the same searchJobs() result the Jobs page uses, so both pages agree.
// Reads SQLite while rendering → connection() first; the segment has loading.tsx and error.tsx.
import { connection } from "next/server";
import { getProfile } from "@/lib/profile";
import { searchJobs } from "@/lib/jobs";
import { analyzeGaps, topGap } from "@/lib/gaps";
import { isFamily, parseGapQuery, sortGaps } from "@/lib/gap-filters";
import { hasOpenProposal } from "@/lib/proposals";
import { guideFor, type SkillGuide } from "@/lib/skill-guide";
import { getOrCreateGuide } from "@/lib/skill-guide-ai";
import { FAMILY_LABELS } from "@/lib/families";
import type { Family } from "@/lib/profile-input";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { GapControls } from "./gap-controls";
import { GapHero } from "./gap-hero";
import { GapTable } from "./gap-table";

export default async function SkillsPage({ searchParams }: PageProps<"/skills">) {
  await connection();
  const query = parseGapQuery(await searchParams);
  const profile = await getProfile();
  if (!profile) return null;

  const search = await searchJobs(profile);
  const visible = query.family ? search.items.filter((item) => item.family === query.family) : search.items;
  const visibleIds = new Set(visible.map((item) => item.id));
  const gaps = sortGaps(
    analyzeGaps(
      search.gapOffers.filter((offer) => visibleIds.has(offer.id)),
      profile,
    ),
    query.sort,
  );

  const families = profile.prefs.families.filter(isFamily);
  const selected = gaps.find((gap) => gap.key === query.skill) ?? topGap(gaps);

  let guide: SkillGuide | null = null;
  let aiGenerated = false;
  let openProposal = false;
  if (selected) {
    guide = guideFor(selected.key);
    if (!guide) {
      guide = await getOrCreateGuide(selected.key, selected.name);
      aiGenerated = guide !== null;
    }
    openProposal = await hasOpenProposal(selected.key);
  }

  const subtitle = `${visible.length} matching ${visible.length === 1 ? "job" : "jobs"} · ${describeRoles(
    query.family,
    families,
  )}`;

  return (
    <div>
      <PageHeader
        title="Skill gaps"
        subtitle={subtitle}
        actions={<GapControls query={query} families={families} />}
      />

      {visible.length === 0 ? (
        <EmptyState
          title="No jobs in your current search"
          description="Your search preferences match no offer in the snapshot. Widen them to see which skills would unlock more jobs."
          actions={
            <LinkButton href="/onboarding?step=3" variant="secondary">
              Edit search preferences
            </LinkButton>
          }
        />
      ) : selected === null ? (
        <EmptyState
          title="Every requirement in your search is already verified"
          description="Nothing is missing right now. Come back after the next import or when you change your search."
        />
      ) : (
        <>
          <GapHero
            gap={selected}
            total={visible.length}
            guide={guide}
            aiGenerated={aiGenerated}
            openProposal={openProposal}
          />
          <GapTable gaps={gaps} total={visible.length} query={query} />
          <p className="mt-6 max-w-3xl text-xs text-slate-500">
            Estimates show how verifying a skill would change your match with the jobs in this search. Measured on the
            28 Nov 2026 offers snapshot.
          </p>
        </>
      )}
    </div>
  );
}

/** "Java/Backend and Full-stack", or "all roles" when the candidate has no role preference. */
function describeRoles(selected: Family | null, families: Family[]): string {
  if (selected) return FAMILY_LABELS[selected];
  if (families.length === 0) return "all roles";
  return families.map((family) => FAMILY_LABELS[family]).join(" and ");
}
