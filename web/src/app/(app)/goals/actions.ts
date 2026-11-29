"use server";

// Server Action for /goals: accept, skip or finish one goal of this week.
// The goal payload is never taken from the form: a suggestion is re-computed on the server and looked up by id,
// so only goals JobMaxxer itself proposed can be stored. Marking a goal done does NOT verify any skill.
import { revalidatePath } from "next/cache";
import { insertGoal, setGoalStatus, suggestGoals } from "@/lib/goals";
import { getProfile } from "@/lib/profile";
import { formText } from "@/lib/value";
import { isGoalStatus } from "@/lib/weekly-goals";

export type GoalActionResult = { ok: boolean; message?: string };

export async function setGoalStatusAction(_prev: GoalActionResult, formData: FormData): Promise<GoalActionResult> {
  const id = formText(formData, "id").trim();
  const status = formText(formData, "status");
  if (!id || !isGoalStatus(status) || status === "suggested") {
    return { ok: false, message: "Unknown goal or action." };
  }

  if (!setGoalStatus(id, status)) {
    const profile = await getProfile();
    if (!profile) return { ok: false, message: "Create your profile first." };
    const { goals, weekStart } = await suggestGoals(profile);
    const goal = goals.find((item) => item.id === id);
    if (!goal) return { ok: false, message: "This suggestion changed in the meantime — reload the page." };
    insertGoal(goal, status, weekStart);
  }

  revalidatePath("/goals");
  return { ok: true };
}
