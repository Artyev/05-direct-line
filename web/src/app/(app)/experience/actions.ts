"use server";

// Server Actions for the experience page: manual skill add, skill decision, remove skill.
import { revalidatePath } from "next/cache";
import {
  deleteProfileSkill,
  listProfileSkills,
  setSkillStatus,
  upsertProfileSkill,
} from "@/lib/profile";
import { validateManualSkill, validateSkillDecision } from "@/lib/profile-input";
import { skillKey } from "@/lib/skills";

export type ActionResult = { ok: boolean; message?: string; errors?: Record<string, string> };

const field = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

export async function addManualSkillAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = validateManualSkill({
    name: field(formData, "name"),
    contribution: field(formData, "contribution"),
    status: field(formData, "status"),
    projectName: field(formData, "projectName"),
  });
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  const key = skillKey(parsed.value.name);
  const existing = (await listProfileSkills()).find((skill) => skill.key === key);
  const contribution = parsed.value.projectName
    ? `${parsed.value.contribution} (${parsed.value.projectName})`
    : parsed.value.contribution;

  upsertProfileSkill({
    name: parsed.value.name,
    status: parsed.value.status,
    sourceKind: "manual",
    sourceRef: null,
    evidence: null,
    contribution,
  });
  revalidatePath("/experience");
  revalidatePath("/onboarding");
  return {
    ok: true,
    message: existing ? `Updated ${parsed.value.name}` : `Added ${parsed.value.name}`,
  };
}

export async function setSkillDecisionAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = validateSkillDecision({
    key: field(formData, "key"),
    status: field(formData, "status"),
    contribution: field(formData, "contribution"),
  });
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  setSkillStatus(parsed.value.key, parsed.value.status, parsed.value.contribution);
  revalidatePath("/experience");
  revalidatePath("/onboarding");
  return { ok: true, message: "Saved" };
}

export async function removeSkillAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const key = field(formData, "key").trim();
  if (!key) return { ok: false, errors: { key: "Unknown skill." } };
  deleteProfileSkill(key);
  revalidatePath("/experience");
  revalidatePath("/onboarding");
  return { ok: true, message: "Removed" };
}
