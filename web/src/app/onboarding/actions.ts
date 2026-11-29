"use server";

// Server Actions for onboarding: create profile, load demo profile, save preferences.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createProfile, saveProfilePrefs } from "@/lib/profile";
import { loadDemoStory } from "@/lib/demo-story";
import { validatePrefs, validateProfileIdentity } from "@/lib/profile-input";
import { formText } from "@/lib/value";
import { parseSearchTime } from "@/lib/daily-search";
import { deleteSetting, setSetting } from "@/lib/settings";

/**
 * `values` echoes what was submitted when validation fails: React resets a form after its action, so the form
 * uses these as defaults and the person does not lose their input.
 */
export type ActionResult = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
  values?: Record<string, string | string[]>;
};

/** Every submitted field (multi-value fields as arrays), for re-filling a form after a validation error. */
function submitted(formData: FormData): Record<string, string | string[]> {
  const values: Record<string, string | string[]> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$")) continue; // React's internal action fields
    const all = formData.getAll(key).filter((value): value is string => typeof value === "string");
    values[key] = all.length > 1 || key === "families" || key === "workModes" ? all : (all[0] ?? "");
  }
  return values;
}

export async function createProfileAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = validateProfileIdentity({
    name: formText(formData, "name"),
    email: formText(formData, "email"),
    city: formText(formData, "city"),
    headline: formText(formData, "headline"),
  });
  if (!parsed.ok) return { ok: false, errors: parsed.errors, values: submitted(formData) };

  createProfile(parsed.value);
  for (const path of ["/onboarding", "/experience", "/preferences", "/resume", "/jobs"]) revalidatePath(path);
  return { ok: true, message: "Saved." };
}

/** With `then=jobs` (fresh install: the button sits next to the profile form) a loaded demo opens /jobs directly. */
export async function loadDemoProfileAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  let result: ActionResult;
  try {
    const applications = await loadDemoStory();
    revalidatePath("/applications");
    revalidatePath("/goals");
    revalidatePath("/interview");
    result = { ok: true, message: `Demo loaded: Alex Kovac with ${applications} SIMULATED applications over 3 weeks.` };
  } catch {
    result = { ok: false, message: "Could not load the demo. Try again." };
  }
  revalidatePath("/onboarding");
  revalidatePath("/experience");
  if (result.ok && formText(formData, "then") === "jobs") redirect("/jobs");
  return result;
}

export async function savePrefsAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const families = formData.getAll("families").filter((v): v is string => typeof v === "string");
  const workModes = formData.getAll("workModes").filter((v): v is string => typeof v === "string");
  const citiesRaw = formText(formData, "cities");
  const cities = citiesRaw.split(",").map((c) => c.trim()).filter(Boolean);
  const minSalaryRaw = formText(formData, "minSalaryEur").trim();
  const minSalaryEur = minSalaryRaw === "" ? null : Number(minSalaryRaw);
  const autoThresholdRaw = formText(formData, "autoThreshold").trim();
  const autoThreshold = autoThresholdRaw === "" ? 85 : Number(autoThresholdRaw);

  const parsed = validatePrefs({
    families,
    cities,
    workModes,
    minSalaryEur,
    juniorOnly: formData.get("juniorOnly") === "on",
    sendMode: formText(formData, "sendMode") || "review",
    autoThreshold,
  });
  const searchTime = formText(formData, "searchTime").trim();
  if (parseSearchTime(searchTime) === null) {
    return {
      ok: false,
      errors: { ...(parsed.ok ? {} : parsed.errors), searchTime: "Enter a time like 20:00." },
      values: submitted(formData),
    };
  }
  if (!parsed.ok) return { ok: false, errors: parsed.errors, values: submitted(formData) };

  saveProfilePrefs(parsed.value);
  setSetting("search_time", searchTime);
  setSetting("search_enabled", formData.get("searchEnabled") === "on" ? "1" : "0");
  if (formData.get("cohortOptIn") === "on") setSetting("cohort_opt_in", "1");
  else deleteSetting("cohort_opt_in");
  for (const path of ["/onboarding", "/preferences", "/jobs", "/skills", "/applications", "/resume"]) revalidatePath(path);
  // Onboarding continues to the result of the preferences (the matching jobs); /preferences stays put.
  if (formText(formData, "context") === "onboarding") redirect("/jobs");
  return { ok: true, message: "Preferences saved. Jobs are re-ranked with them." };
}
