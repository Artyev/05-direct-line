// Step 2: reuse the skills table + verify panel from /experience.
import type { ProfileSkillRow } from "@/lib/profile";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { sourceLabel } from "@/lib/source-label";

export function SkillsManager({ skills }: { skills: ProfileSkillRow[] }) {
  if (skills.length === 0) {
    return (
      <EmptyState
        title="No skills yet"
        description="Import a source, add a skill by hand, or load the demo profile to explore."
        actions={
          <>
            <LinkButton href="/experience?add=1">Add a skill by hand</LinkButton>
            <LinkButton href="/onboarding?step=1" variant="secondary">
              Back to sources
            </LinkButton>
          </>
        }
      />
    );
  }
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#1E293B] text-[13px] text-white">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Skill</th>
              <th scope="col" className="px-4 py-3 font-medium">Source</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {skills.map((skill) => (
              <tr key={skill.key} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-900">{skill.name}</td>
                <td className="px-4 py-3 text-slate-600">
                  {sourceLabel({ source_kind: skill.source_kind, source_ref: skill.source_ref })}
                </td>
                <td className="px-4 py-3"><StatusBadge status={skill.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end">
        <LinkButton href="/onboarding?step=3">Continue to preferences</LinkButton>
      </div>
    </div>
  );
}
