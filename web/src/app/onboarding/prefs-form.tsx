"use client";

// Search preferences form, shared by onboarding step 3 ("Continue to jobs") and /preferences ("Save").
// Grouped into what jobs, how to apply, daily search and privacy; rarely used options are disclosed on demand.
import { useActionState, useState } from "react";
import type { ProfilePrefs } from "@/lib/profile";
import { FAMILIES, type Family } from "@/lib/profile-input";
import { FAMILY_LABELS } from "@/lib/families";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { savePrefsAction, type ActionResult } from "./actions";

const INITIAL: ActionResult = { ok: false };

const WORK_MODE_LABELS: Record<ProfilePrefs["workModes"][number], string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};

/** Roles most junior IT students look for; the rest sit behind "More roles". */
const COMMON_FAMILIES: Family[] = ["backend", "frontend", "fullstack", "mobile", "devops_cloud", "data_ai_ml"];

const INPUT =
  "mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200";

export type PrefsFormProps = {
  prefs: ProfilePrefs;
  search: { enabled: boolean; time: string };
  cohortOptIn: boolean;
  /** onboarding: saving continues to Jobs; settings: saving stays on the page. */
  context: "onboarding" | "settings";
};

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-xs text-red-700">{message}</p> : null;
}

function FamilyCheckbox({ family, checked }: { family: Family; checked: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name="families" value={family} defaultChecked={checked} />
      {FAMILY_LABELS[family]}
    </label>
  );
}

/** After a failed save the form shows what was submitted, not the stored preferences. */
function effectiveValues(props: PrefsFormProps, values: ActionResult["values"]) {
  const { prefs, search, cohortOptIn } = props;
  if (!values) {
    return {
      families: prefs.families as string[],
      cities: prefs.cities.join(", "),
      minSalaryEur: prefs.minSalaryEur === null ? "" : String(prefs.minSalaryEur),
      workModes: prefs.workModes as string[],
      juniorOnly: prefs.juniorOnly,
      autoThreshold: String(prefs.autoThreshold),
      searchEnabled: search.enabled,
      searchTime: search.time,
      cohortOptIn,
    };
  }
  const list = (key: string) => {
    const value = values[key];
    return Array.isArray(value) ? value : value ? [value] : [];
  };
  const one = (key: string) => {
    const value = values[key];
    return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
  };
  return {
    families: list("families"),
    cities: one("cities"),
    minSalaryEur: one("minSalaryEur"),
    workModes: list("workModes"),
    juniorOnly: one("juniorOnly") === "on",
    autoThreshold: one("autoThreshold"),
    searchEnabled: one("searchEnabled") === "on",
    searchTime: one("searchTime"),
    cohortOptIn: one("cohortOptIn") === "on",
  };
}

export function PrefsForm(props: PrefsFormProps) {
  const { prefs, context } = props;
  const [state, formAction, pending] = useActionState(savePrefsAction, INITIAL);
  const [mode, setMode] = useState(prefs.sendMode);
  const v = effectiveValues(props, state.ok ? undefined : state.values);
  const otherFamilies = FAMILIES.filter((family) => !COMMON_FAMILIES.includes(family));
  const otherSelected = otherFamilies.some((family) => v.families.includes(family));

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="context" value={context} />

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">What jobs</h2>
        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-slate-900">Roles</legend>
          <p className="text-xs text-slate-500">Leave all empty to see every role.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {COMMON_FAMILIES.map((family) => (
              <FamilyCheckbox key={family} family={family} checked={v.families.includes(family)} />
            ))}
          </div>
          <details className="mt-2" open={otherSelected}>
            <summary className="cursor-pointer text-sm text-blue-700">More roles</summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {otherFamilies.map((family) => (
                <FamilyCheckbox key={family} family={family} checked={v.families.includes(family)} />
              ))}
            </div>
          </details>
          <FieldError message={state.errors?.families} />
        </fieldset>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="cities" className="block text-sm font-medium text-slate-900">
              Cities
            </label>
            <input id="cities" name="cities" defaultValue={v.cities} placeholder="e.g. Bratislava, Košice" className={`${INPUT} w-full`} />
            <p className="mt-1 text-xs text-slate-500">Separate with commas. Remote jobs are always included.</p>
            <FieldError message={state.errors?.cities} />
          </div>
          <div>
            <label htmlFor="minSalaryEur" className="block text-sm font-medium text-slate-900">
              Minimum salary (€ / month)
            </label>
            <input id="minSalaryEur" name="minSalaryEur" type="number" min={0} max={20000} defaultValue={v.minSalaryEur} className={`${INPUT} w-40`} />
            <p className="mt-1 text-xs text-slate-500">Jobs without a salary are still shown.</p>
            <FieldError message={state.errors?.minSalaryEur} />
          </div>
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-slate-900">Work mode</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {(Object.keys(WORK_MODE_LABELS) as ProfilePrefs["workModes"][number][]).map((workMode) => (
              <label key={workMode} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="workModes" value={workMode} defaultChecked={v.workModes.includes(workMode)} />
                {WORK_MODE_LABELS[workMode]}
              </label>
            ))}
          </div>
          <FieldError message={state.errors?.workModes} />
        </fieldset>

        <label className="mt-5 flex items-center gap-2 text-sm">
          <input type="checkbox" name="juniorOnly" defaultChecked={v.juniorOnly} />
          Only junior-friendly jobs
        </label>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">How to apply</h2>
        {/* Uncontrolled on purpose: React 19 resets the form after the action, and a reset restores
            defaultChecked — a controlled `checked` would snap back to the mode the page was loaded with. */}
        <fieldset className="mt-3 space-y-2 text-sm">
          <legend className="sr-only">Application mode</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="sendMode" value="review" defaultChecked={mode === "review"} onChange={() => setMode("review")} />
            I review and send each application (recommended)
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="sendMode" value="auto" defaultChecked={mode === "auto"} onChange={() => setMode("auto")} />
            Send automatically when the match is high enough
          </label>
          <p className="pl-6 text-xs text-slate-500">
            The daily search sends up to 5 qualifying jobs per run to JobBoard (our simulated portal) and lists them in
            its report.
          </p>
        </fieldset>
        {mode === "auto" ? (
          <div className="mt-3">
            <label htmlFor="autoThreshold" className="block text-sm text-slate-700">
              Minimum match (0–100)
            </label>
            <input id="autoThreshold" name="autoThreshold" type="number" min={0} max={100} defaultValue={v.autoThreshold} className={`${INPUT} w-24`} />
            <FieldError message={state.errors?.autoThreshold} />
          </div>
        ) : (
          <input type="hidden" name="autoThreshold" value={prefs.autoThreshold} />
        )}
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">Daily search</h2>
        <p className="mt-1 text-sm text-slate-600">
          JobMaxxer re-checks the jobs once a day and writes you a report. It runs while JobMaxxer is open on this
          computer.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-6">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="searchEnabled" defaultChecked={v.searchEnabled} />
            Run every day at
          </label>
          <div>
            <label htmlFor="searchTime" className="sr-only">
              Time
            </label>
            <input id="searchTime" name="searchTime" type="time" required defaultValue={v.searchTime} className={`${INPUT} w-32`} />
          </div>
        </div>
        <FieldError message={state.errors?.searchTime} />
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">Privacy</h2>
        <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" name="cohortOptIn" defaultChecked={v.cohortOptIn} className="mt-0.5" />
          <span>
            Share my outcomes anonymously for group insights
            <span className="block text-xs text-slate-500">
              Only role, outcome and CV features — never your CV text, letters, names or employers. The group shown in
              the demo is SIMULATED.
            </span>
          </span>
        </label>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : context === "onboarding" ? "Save and show my jobs" : "Save preferences"}
        </Button>
        {state.message ? (
          <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-700"}`}>
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
