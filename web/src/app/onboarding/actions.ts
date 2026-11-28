"use server";

// Server Actions for onboarding: create profile, load demo profile, save preferences.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createProfile, saveProfilePrefs } from "@/lib/profile";
import { loadDemoProfile } from "@/lib/demo-profile";
import { validatePrefs, validateProfileIdentity } from "@/lib/profile-input";

export type ActionResult = { ok: boolean; message?: string; errors?: Record<string, string> };

const field = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

export async function createProfileAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = validateProfileIdentity({
    name: field(formData, "name"),
    email: field(formData, "email"),
    city: field(formData, "city"),
    headline: field(formData, "headline"),
  });
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  createProfile(parsed.value);
  revalidatePath("/onboarding");
  revalidatePath("/experience");
  return { ok: true, message: "Profile saved." };
}

export async function loadDemoProfileAction(): Promise<ActionResult> {
  try {
    loadDemoProfile();
  } catch {
    return { ok: false, message: "Could not load the demo profile. Your current profile was kept." };
  }
  revalidatePath("/onboarding");
  revalidatePath("/experience");
  return { ok: true, message: "Demo profile loaded." };
}

export async function savePrefsAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const families = formData.getAll("families").filter((v): v is string => typeof v === "string");
  const workModes = formData.getAll("workModes").filter((v): v is string => typeof v === "string");
  const citiesRaw = field(formData, "cities");
  const cities = citiesRaw.split(",").map((c) => c.trim()).filter(Boolean);
  const minSalaryRaw = field(formData, "minSalaryEur").trim();
  const minSalaryEur = minSalaryRaw === "" ? null : Number(minSalaryRaw);
  const autoThresholdRaw = field(formData, "autoThreshold").trim();
  const autoThreshold = autoThresholdRaw === "" ? 85 : Number(autoThresholdRaw);

  const parsed = validatePrefs({
    families,
    cities,
    workModes,
    minSalaryEur,
    juniorOnly: formData.get("juniorOnly") === "on",
    sendMode: field(formData, "sendMode") || "review",
    autoThreshold,
  });
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  saveProfilePrefs(parsed.value);
  revalidatePath("/onboarding");
  revalidatePath("/experience");
  redirect("/experience");
}
