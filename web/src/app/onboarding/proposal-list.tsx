// Server component: open proposals grouped by import, rendered with the shared ProposalCard.
import type { ProposalGroup } from "@/lib/proposals";
import { sourceLabel } from "@/lib/source-label";
import { ProposalCard } from "./proposal-card";

export function ProposalList({ groups }: { groups: ProposalGroup[] }) {
  if (groups.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Nothing to review. Import a source to get suggestions.
      </p>
    );
  }
  return (
    <div className="space-y-8">
      {groups.map((group) => (
        <section key={group.import.id} aria-labelledby={`import-${group.import.id}`}>
          <h2 id={`import-${group.import.id}`} className="mb-3 text-sm font-semibold text-slate-900">
            {sourceLabel({ source_kind: group.import.sourceKind, source_ref: group.import.sourceRef })}
            <span className="ml-2 font-normal text-slate-500">
              {group.proposals.length} suggestion{group.proposals.length === 1 ? "" : "s"}
            </span>
          </h2>
          <div className="space-y-4">
            {group.proposals.map((proposal) => (
              <ProposalCard key={proposal.id} proposal={proposal} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

