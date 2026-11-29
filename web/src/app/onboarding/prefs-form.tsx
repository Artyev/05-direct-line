"use client";

// Step 3: search preferences form.
import { useActionState } from "react";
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

export function PrefsForm({ prefs, search }: { prefs: ProfilePrefs; search: { enabled: boolean; time: string } }) {
  const [state, formAction, pending] = useActionState(savePrefsAction, INITIAL);

  return (
    <Card>
      <form action={formAction} className="space-y-6">
        <fieldset>
          <legend className="text-sm font-semibold text-slate-900">Role families</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {FAMILIES.map((family: Family) => (
              <label key={family} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="families"
                  value={family}
                  defaultChecked={prefs.families.includes(family)}
                />
                {FAMILY_LABELS[family]}
              </label>
            ))}
          </div>
          {state.errors?.families ? <p className="mt-1 text-xs text-red-700">{state.errors.families}</p> : null}
        </fieldset>

        <div>
          <label htmlFor="cities" className="block text-sm font-semibold text-slate-900">
            Cities (comma-separated)
          </label>
          <input
            id="cities"
            name="cities"
            defaultValue={prefs.cities.join(", ")}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.cities ? <p className="mt-1 text-xs text-red-700">{state.errors.cities}</p> : null}
        </div>

        <fieldset>
          <legend className="text-sm font-semibold text-slate-900">Work modes</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {(Object.keys(WORK_MODE_LABELS) as ProfilePrefs["workModes"][number][]).map((mode) => (
              <label key={mode} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="workModes"
                  value={mode}
                  defaultChecked={prefs.workModes.includes(mode)}
                />
                {WORK_MODE_LABELS[mode]}
              </label>
            ))}
          </div>
          {state.errors?.workModes ? <p className="mt-1 text-xs text-red-700">{state.errors.workModes}</p> : null}
        </fieldset>

        <div>
          <label htmlFor="minSalaryEur" className="block text-sm font-semibold text-slate-900">
            Minimum salary (€)
          </label>
          <input
            id="minSalaryEur"
            name="minSalaryEur"
            type="number"
            min={0}
            max={20000}
            defaultValue={prefs.minSalaryEur ?? ""}
            className="mt-1 w-40 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          <p className="mt-1 text-xs text-slate-500">Offers without a salary are still shown.</p>
          {state.errors?.minSalaryEur ? (
            <p className="mt-1 text-xs text-red-700">{state.errors.minSalaryEur}</p>
          ) : null}
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="juniorOnly" defaultChecked={prefs.juniorOnly} />
          Only junior-friendly offers
        </label>

        <fieldset>
          <legend className="text-sm font-semibold text-slate-900">Application mode</legend>
          <div className="mt-2 space-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" name="sendMode" value="review" defaultChecked={prefs.sendMode === "review"} />
              Review each application (recommended)
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="sendMode" value="auto" defaultChecked={prefs.sendMode === "auto"} />
              Auto-send when match ≥ threshold
            </label>
          </div>
          <div className="mt-3">
            <label htmlFor="autoThreshold" className="block text-sm text-slate-700">Threshold (0–100)</label>
            <input
              id="autoThreshold"
              name="autoThreshold"
              type="number"
              min={0}
              max={100}
              defaultValue={prefs.autoThreshold}
              className="mt-1 w-24 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
            {state.errors?.autoThreshold ? (
              <p className="mt-1 text-xs text-red-700">{state.errors.autoThreshold}</p>
            ) : null}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold text-slate-900">Daily search</legend>
          <p className="mt-1 text-xs text-slate-500">
            JobMaxxer re-scores the offers once a day and writes you a search report. It runs while JobMaxxer is running
            on this computer; you can also run it any time from Jobs.
          </p>
          <label className="mt-2 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="searchEnabled" defaultChecked={search.enabled} />
            Run the search every day
          </label>
          <div className="mt-2">
            <label htmlFor="searchTime" className="block text-sm text-slate-700">Time</label>
            <input
              id="searchTime"
              name="searchTime"
              type="time"
              required
              defaultValue={search.time}
              className="mt-1 w-32 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
            {state.errors?.searchTime ? <p className="mt-1 text-xs text-red-700">{state.errors.searchTime}</p> : null}
          </div>
        </fieldset>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save preferences"}</Button>
          {state.message ? <p className="text-sm text-green-700">{state.message}</p> : null}
        </div>
      </form>
    </Card>
  );
}
