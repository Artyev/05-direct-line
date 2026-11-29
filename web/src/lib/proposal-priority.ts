// Keeps the import review short (FigJam risk "the import itself becomes the routine"): per source, show the
// few proposals the person's job search actually asks for, and fold the rest.
// Pure module (no database, no Next.js) — unit-tested in proposal-priority.test.ts.
import type { Requirement } from "./matching";
import type { ProposalGroup, Proposal } from "./proposals";
import { coveredKeys, skillKey } from "./skills";

export const DEFAULT_PER_SOURCE = 3;

export type RankedProposal = Proposal & {
  /** Offers in the current search whose requirements this skill would cover (directly or via IMPLIES). */
  demand: number;
};

export type FocusedGroup = {
  import: ProposalGroup["import"];
  shown: RankedProposal[];
  hidden: RankedProposal[];
};

export type ReviewQueue = { groups: FocusedGroup[]; offers: number; hiddenTotal: number };

/** One set of requirement keys per offer, so demand is counted once per offer. */
export function offerKeySets(offers: { requirements: Pick<Requirement, "name">[] }[]): Set<string>[] {
  return offers.map((offer) => new Set(offer.requirements.map((requirement) => skillKey(requirement.name))));
}

/** Number of offers that ask for the skill or for a skill it implies (PostgreSQL also answers "SQL"). */
export function demandFor(key: string, offers: Set<string>[]): number {
  const covered = [...coveredKeys(key)];
  return offers.filter((keys) => covered.some((candidate) => keys.has(candidate))).length;
}

/** AI-generated findings need a decision most; then unclear ones; the person's own work last. */
const ACTOR_ORDER: Record<Proposal["actor"], number> = { ai: 0, unclear: 1, user: 2 };

export function focusReview(
  groups: ProposalGroup[],
  offers: Set<string>[],
  options: { perSource?: number; showAll?: boolean } = {},
): ReviewQueue {
  const perSource = options.showAll ? Number.POSITIVE_INFINITY : (options.perSource ?? DEFAULT_PER_SOURCE);
  let hiddenTotal = 0;
  const focused = groups.map((group) => {
    const ranked = group.proposals
      .map((proposal) => ({ ...proposal, demand: demandFor(proposal.skillKey, offers) }))
      .sort(
        (a, b) =>
          b.demand - a.demand ||
          ACTOR_ORDER[a.actor] - ACTOR_ORDER[b.actor] ||
          a.skillName.localeCompare(b.skillName),
      );
    const shown = ranked.slice(0, perSource);
    const hidden = ranked.slice(shown.length);
    hiddenTotal += hidden.length;
    return { import: group.import, shown, hidden };
  });
  return { groups: focused, offers: offers.length, hiddenTotal };
}
