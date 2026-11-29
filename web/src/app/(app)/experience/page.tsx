// My experience: skills table + verify panel, projects list, and the manual add form (?add=1).
import { connection } from "next/server";
import { getProfile, listProjects, type ProfileSkillRow } from "@/lib/profile";
import { listOpenProposals } from "@/lib/proposals";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { InterviewLink } from "@/components/interview-link";
import { sourceLabel } from "@/lib/source-label";
import { ProposalList } from "@/app/onboarding/proposal-list";
import { SkillPanel } from "./skill-panel";
import { ManualSkillForm } from "./manual-skill-form";
import { ProjectList } from "./project-list";

type Tab = "skills" | "projects" | "review";

const TABS: { id: Tab; label: string }[] = [
  { id: "skills", label: "Skills" },
  { id: "projects", label: "Projects" },
  { id: "review", label: "To review" },
];

function parseTab(value: string | string[] | undefined): Tab {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "projects" || raw === "review" ? raw : "skills";
}

export default async function ExperiencePage({ searchParams }: PageProps<"/experience">) {
  await connection();
  const sp = await searchParams;
  const profile = await getProfile();
  if (!profile) return null;
  const projects = await listProjects();
  // Always loaded: the "To review" count must be the same on every tab.
  const groups = await listOpenProposals();

  const tab = parseTab(sp.tab);
  const addOpen = sp.add === "1";
  const selectedKey = typeof sp.skill === "string" ? sp.skill : null;

  const skills = profile.skills;
  const toReview = skills.filter((s) => s.status === "needs_review");
  const selected = selectedKey ? skills.find((s) => s.key === selectedKey) ?? null : null;

  const openProposals = groups.reduce((sum, group) => sum + group.proposals.length, 0);
  const counts: Record<Tab, number> = {
    skills: skills.length,
    projects: projects.length,
    review: toReview.length + openProposals,
  };

  const visibleSkills: ProfileSkillRow[] = tab === "review" ? toReview : skills;

  return (
    <div>
      <PageHeader
        title="My experience"
        subtitle="Verify the skills and contributions you want to include in your resume."
        actions={
          <LinkButton href={addOpen ? "/experience" : "/experience?add=1"}>
            {addOpen ? "Close form" : "Add experience"}
          </LinkButton>
        }
      />

      {addOpen ? <ManualSkillForm /> : null}

      <nav aria-label="Experience views" className="mb-4 flex gap-1 border-b border-slate-200">
        {TABS.map((t) => {
          const active = t.id === tab;
          const href = t.id === "skills" ? "/experience" : `/experience?tab=${t.id}`;
          return (
            <a
              key={t.id}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`-mb-px border-b-2 px-3 py-2 text-sm ${
                active
                  ? "border-blue-700 font-medium text-blue-700"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label} · {counts[t.id]}
            </a>
          );
        })}
      </nav>

      {tab === "review" ? (
        <div className="space-y-6">
          {counts.review === 0 ? (
            <EmptyState
              title="Nothing to review"
              description="Every imported finding has a decision. New imports from Sources show up here."
              actions={<LinkButton href="/integrations" variant="secondary">Open Sources</LinkButton>}
            />
          ) : (
            <InterviewLink count={counts.review} />
          )}
          {openProposals > 0 ? (
            <details>
              <summary className="cursor-pointer text-sm text-blue-700">
                Or review the {openProposals === 1 ? "finding" : `${openProposals} findings`} as cards here
              </summary>
              <div className="mt-4">
                <ProposalList groups={groups} />
              </div>
            </details>
          ) : null}
          {toReview.length > 0 ? (
            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
              <SkillsTable skills={toReview} selectedKey={selectedKey} tab={tab} />
              <SkillPanel skill={selected} />
            </div>
          ) : null}
        </div>
      ) : tab === "projects" ? (
        projects.length === 0 ? (
          <EmptyState title="No projects yet" description="Projects appear here after you connect a source." />
        ) : (
          <ProjectList projects={projects} />
        )
      ) : visibleSkills.length === 0 ? (
        <EmptyState
          title="No skills yet"
          description="Add a skill by hand or connect a source to import them."
          actions={
            <>
              <LinkButton href="/experience?add=1">Add experience</LinkButton>
              <LinkButton href="/integrations" variant="secondary">
                Connect sources
              </LinkButton>
            </>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <SkillsTable skills={visibleSkills} selectedKey={selectedKey} tab={tab} />
          <SkillPanel skill={selected} />
        </div>
      )}
    </div>
  );
}

function SkillsTable({
  skills,
  selectedKey,
  tab,
}: {
  skills: ProfileSkillRow[];
  selectedKey: string | null;
  tab: Tab;
}) {
  return (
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
          {skills.map((skill) => {
            const active = skill.key === selectedKey;
            const href = `/experience?tab=${tab}&skill=${encodeURIComponent(skill.key)}`;
            return (
              <tr key={skill.key} className={active ? "bg-blue-50" : "hover:bg-slate-50"}>
                <td className="px-4 py-3">
                  <a href={href} className="font-medium text-slate-900 hover:text-blue-700">
                    {skill.name}
                  </a>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {sourceLabel({ source_kind: skill.source_kind, source_ref: skill.source_ref })}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={skill.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

