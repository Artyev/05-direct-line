// /preferences — the one place to change what jobs JobMaxxer looks for, how it applies, the daily search and
// privacy. Saving stays on this page (the onboarding copy of the form continues to /jobs instead).
import { Suspense } from "react";
import { connection } from "next/server";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { searchTimeOrDefault } from "@/lib/daily-search";
import { getProfile } from "@/lib/profile";
import { readSettings } from "@/lib/settings";
import { IdentityForm } from "../../onboarding/identity-form";
import { PrefsForm } from "../../onboarding/prefs-form";

async function PreferencesBody() {
  await connection();
  const [profile, settings] = await Promise.all([getProfile(), readSettings()]);
  if (!profile) {
    return (
      <EmptyState
        title="No profile yet"
        description="Create your profile first; preferences belong to it."
        actions={<LinkButton href="/onboarding">Set up your profile</LinkButton>}
      />
    );
  }
  return (
    <div className="space-y-6">
      <IdentityForm
        identity={{ name: profile.name, email: profile.email ?? "", city: profile.city ?? "", headline: profile.headline ?? "" }}
      />
      <PrefsForm
        context="settings"
        prefs={profile.prefs}
        search={{ enabled: settings.search_enabled !== "0", time: searchTimeOrDefault(settings.search_time) }}
        cohortOptIn={settings.cohort_opt_in === "1"}
      />
    </div>
  );
}

export default function PreferencesPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Preferences" subtitle="Your details, what jobs to look for and how JobMaxxer applies for you." />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading preferences…</p>}>
        <PreferencesBody />
      </Suspense>
    </div>
  );
}
