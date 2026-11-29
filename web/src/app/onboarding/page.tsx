// Onboarding: three tabbed steps (Sources, Verify experience, Search preferences).
import { connection } from "next/server";
import { getProfile } from "@/lib/profile";
import { listOpenProposals } from "@/lib/proposals";
import { readSettings } from "@/lib/settings";
import { searchTimeOrDefault } from "@/lib/daily-search";
import { PageHeader } from "@/components/ui/page-header";
import { InterviewLink } from "@/components/interview-link";
import { IdentityForm } from "./identity-form";
import { SourcesStep } from "./sources-step";
import { DemoLoader } from "./demo-loader";
import { PrefsForm } from "./prefs-form";
import { SkillsManager } from "./skills-manager";
import { ProposalList } from "./proposal-list";

type Step = 1 | 2 | 3;

const TABS: { step: Step; label: string }[] = [
  { step: 1, label: "1. Sources" },
  { step: 2, label: "2. Verify experience" },
  { step: 3, label: "3. Search preferences" },
];

function parseStep(value: string | string[] | undefined): Step {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "2") return 2;
  if (raw === "3") return 3;
  return 1;
}

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  await connection();
  const sp = await searchParams;
  const step = parseStep(sp.step);
  const profile = await getProfile();
  const groups = step === 2 ? await listOpenProposals() : [];
  const settings = step === 3 ? await readSettings() : {};

  return (
    <div>
      <PageHeader
        title="Set up your profile"
        subtitle="Everything you add here becomes evidence for your applications."
      />

      <nav aria-label="Onboarding steps" className="mb-6 flex gap-1 border-b border-slate-200">
        {TABS.map((tab) => {
          const active = tab.step === step;
          return (
            <a
              key={tab.step}
              href={`/onboarding?step=${tab.step}`}
              aria-current={active ? "page" : undefined}
              className={`-mb-px border-b-2 px-3 py-2 text-sm ${
                active
                  ? "border-blue-700 font-medium text-blue-700"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </a>
          );
        })}
      </nav>

      {step === 1 ? (
        profile ? (
          <SourcesStep />
        ) : (
          <div className="space-y-6">
            <IdentityForm />
            <DemoLoader hasProfile={false} />
          </div>
        )
      ) : null}
      {step === 2 ? (
        profile ? (
          <div className="space-y-8">
            <InterviewLink
              count={
                groups.reduce((sum, group) => sum + group.proposals.length, 0) +
                profile.skills.filter((skill) => skill.status === "needs_review").length
              }
            />
            <ProposalList groups={groups} />
            <SkillsManager skills={profile.skills} />
          </div>
        ) : (
          <p className="text-sm text-slate-600">Create your profile first.</p>
        )
      ) : null}
      {step === 3 ? (
        profile ? (
          <PrefsForm
            context="onboarding"
            cohortOptIn={settings.cohort_opt_in === "1"}
            prefs={profile.prefs}
            search={{
              enabled: settings.search_enabled !== "0",
              time: searchTimeOrDefault(settings.search_time),
            }}
          />
        ) : (
          <p className="text-sm text-slate-600">Create your profile first.</p>
        )
      ) : null}
    </div>
  );
}

