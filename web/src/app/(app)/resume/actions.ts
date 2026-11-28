"use server";

// Server Actions for /resume: generate a draft from verified facts, save manual edits, ask the AI for an edit,
// and approve & send the stored resume to JobBoard (our MOCK portal).
// Every path ends in checkDraft, so an unverified claim is removed even when the user typed it by hand.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { findApplicationByOffer } from "@/lib/applications";
import { buildAndSaveResume, loadBuildContext } from "@/lib/resume-build";
import { checkDraft, editDraftWithAi, type ResumeDraft } from "@/lib/resume-draft";
import { getResume, saveResume } from "@/lib/resumes";
import { sendApplication } from "@/lib/send-application";

export type ResumeActionResult = { ok: boolean; message?: string; errors?: Record<string, string> };

const field = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

export async function generateResumeAction(_prev: ResumeActionResult, formData: FormData): Promise<ResumeActionResult> {
  const offerId = field(formData, "offerId").trim();
  if (!offerId) return { ok: false, errors: { offerId: "Choose a job first." } };

  const context = await loadBuildContext(offerId);
  if (!context) return { ok: false, errors: { offerId: "That job or profile could not be found." } };
  if (context.facts.every((fact) => fact.kind !== "skill")) {
    return { ok: false, errors: { offerId: "Verify at least one skill first." } };
  }

  await buildAndSaveResume(offerId);
  revalidatePath("/resume");
  redirect(`/resume?offer=${encodeURIComponent(offerId)}`);
}

/** Manual save: rebuilds the draft from the textareas, then re-runs the claim check. */
export async function saveResumeAction(_prev: ResumeActionResult, formData: FormData): Promise<ResumeActionResult> {
  const offerId = field(formData, "offerId").trim();
  const stored = offerId ? await getResume(offerId) : null;
  const context = offerId ? await loadBuildContext(offerId) : null;
  if (!stored || !context) return { ok: false, errors: { offerId: "No resume to save yet." } };

  const summary = field(formData, "summary");
  const coverLetter = field(formData, "coverLetter");
  const bulletTexts = formData.getAll("bullet").filter((value): value is string => typeof value === "string");
  const bulletIds = formData.getAll("bulletFactIds").filter((value): value is string => typeof value === "string");

  let cursor = 0;
  const projects = stored.draft.projects.map((project) => ({
    ...project,
    bullets: project.bullets.map((bullet) => {
      const text = bulletTexts[cursor] ?? bullet.text;
      const ids = (bulletIds[cursor] ?? "").split(",").map((id) => id.trim()).filter(Boolean);
      cursor += 1;
      return { text, factIds: ids.length > 0 ? ids : bullet.factIds };
    }),
  }));

  const edited: ResumeDraft = {
    ...stored.draft,
    summary,
    projects,
    coverLetter: { ...stored.draft.coverLetter, text: coverLetter },
    removed: [],
  };
  const checked = checkDraft(edited, context.facts, context.jobForDraft, context.profile, context.relevantSkillKeys);
  saveResume(offerId, checked);
  revalidatePath("/resume");
  return {
    ok: true,
    message: checked.removed.length > 0
      ? `Saved — ${checked.removed.length} unverified line(s) removed`
      : "Saved",
  };
}

export async function suggestEditAction(_prev: ResumeActionResult, formData: FormData): Promise<ResumeActionResult> {
  const offerId = field(formData, "offerId").trim();
  const instruction = field(formData, "instruction").trim();
  if (!instruction) return { ok: false, errors: { instruction: "Describe the edit you want." } };

  const stored = offerId ? await getResume(offerId) : null;
  const context = offerId ? await loadBuildContext(offerId) : null;
  if (!stored || !context) return { ok: false, errors: { instruction: "Generate a resume first." } };

  const edited = await editDraftWithAi(
    stored.draft,
    instruction,
    context.facts,
    context.jobForDraft,
    context.profile,
    context.relevantSkillKeys,
  );
  if (!edited) {
    return { ok: false, errors: { instruction: "The AI could not apply this edit right now. Your draft is unchanged." } };
  }
  saveResume(offerId, edited);
  revalidatePath("/resume");
  return { ok: true, message: "Edit applied" };
}

/** Approve & send: posts the stored resume to JobBoard. Refuses a second send for the same offer. */
export async function sendApplicationAction(_prev: ResumeActionResult, formData: FormData): Promise<ResumeActionResult> {
  const offerId = field(formData, "offerId").trim();
  if (!offerId) return { ok: false, errors: { offerId: "Choose a job first." } };

  const existing = await findApplicationByOffer(offerId);
  if (existing) {
    return { ok: false, errors: { offerId: `Already sent on ${new Date(existing.sentAt).toLocaleDateString("en-GB")}.` } };
  }

  const result = await sendApplication(offerId, "review");
  if (!result.ok) return { ok: false, errors: { offerId: result.error } };

  revalidatePath("/resume");
  revalidatePath("/applications");
  revalidatePath("/receipt");
  redirect(`/applications?id=${result.applicationId}`);
}

