"use server";

// Server Action for deciding on one skill proposal (shared by onboarding step 2 and /experience?tab=review).
import { revalidatePath } from "next/cache";
import { resolveProposal, type Decision } from "@/lib/proposals";
import { formText } from "@/lib/value";

export type ActionResult = { ok: boolean; message?: string; errors?: Record<string, string> };

const DECISIONS: readonly Decision[] = ["verified", "partial", "no_experience", "dismiss"];

export async function resolveProposalAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = Number(formText(formData, "id"));
  if (!Number.isInteger(id) || id <= 0) return { ok: false, errors: { id: "Unknown suggestion." } };

  const decision = formText(formData, "decision");
  if (!DECISIONS.includes(decision as Decision)) return { ok: false, errors: { decision: "Unknown decision." } };

  const result = resolveProposal(id, decision as Decision, formText(formData, "contribution"));
  if (!result.ok) return { ok: false, errors: { contribution: result.error } };

  revalidatePath("/onboarding");
  revalidatePath("/experience");
  revalidatePath("/integrations");
  return { ok: true, message: "Saved" };
}

