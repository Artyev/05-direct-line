"use server";

// Server Actions for /applications: simulate employer replies and run Auto mode (prepare & send up to 5).
// Replies are SIMULATED (deterministic, see lib/simulated-replies.ts); sends go to the JobBoard MOCK API.
import { revalidatePath } from "next/cache";
import { addReply, listOpenApplications, simulatedWeeks } from "@/lib/applications";
import { getProfile } from "@/lib/profile";
import { buildAndSaveResume } from "@/lib/resume-build";
import { sendApplication } from "@/lib/send-application";
import { simulateReply } from "@/lib/simulated-replies";

export type ApplicationsActionResult = { ok: boolean; message?: string };

export type AutoSendItem = { offerId: string; title: string; score: number | null; ok: boolean; message: string };

export type AutoSendResult = { ok: boolean; message?: string; items: AutoSendItem[] };

const MAX_AUTO_SENDS = 5;

/** Plays one SIMULATED week: every open application gets one event (a reply or "no reply yet"). */
export async function simulateRepliesAction(_prev: ApplicationsActionResult): Promise<ApplicationsActionResult> {
  const open = await listOpenApplications();
  if (open.length === 0) return { ok: true, message: "No application is waiting for a reply." };
  const tally = { interview: 0, offer: 0, rejected: 0, none: 0 };
  for (const application of open) {
    const week = simulatedWeeks(application.id) + 1;
    const current = application.status === "interview" ? "interview" : "sent";
    const reply = simulateReply(application.offerId, application.matchScore, week, current);
    addReply(application.id, {
      status: reply.status,
      title: reply.outcome === "none" ? `No reply yet (simulated week ${week})` : reply.title,
      body: reply.body,
      simulated: true,
    });
    if (reply.status === "offer") tally.offer += 1;
    else if (reply.status === "interview") tally.interview += 1;
    else if (reply.status === "rejected") tally.rejected += 1;
    else tally.none += 1;
  }
  revalidatePath("/applications");
  revalidatePath("/receipt");
  const parts = Object.entries(tally)
    .filter(([, n]) => n > 0)
    .map(([kind, n]) => `${n} ${kind === "none" ? "no reply" : kind}`);
  return { ok: true, message: `One SIMULATED week: ${parts.join(", ")}.` };
}

/**
 * Auto mode: for each qualifying offer (score ≥ threshold, no application yet), sequentially
 * build facts → draftResume → saveResume → sendApplication(id, "auto"). Reports every outcome.
 */
export async function autoSendAction(_prev: AutoSendResult, formData: FormData): Promise<AutoSendResult> {
  const profile = await getProfile();
  if (!profile) return { ok: false, message: "Create your profile first.", items: [] };
  if (profile.prefs.sendMode !== "auto") {
    return { ok: false, message: "Auto mode is off — change it in Search preferences.", items: [] };
  }

  const raw = formData.get("offerIds");
  const offerIds = typeof raw === "string" ? raw.split(",").map((id) => id.trim()).filter(Boolean) : [];
  if (offerIds.length === 0) return { ok: false, message: "Nothing to send.", items: [] };

  const items: AutoSendItem[] = [];
  for (const offerId of offerIds.slice(0, MAX_AUTO_SENDS)) {
    const draft = await buildAndSaveResume(offerId);
    if (!draft) {
      items.push({ offerId, title: offerId, score: null, ok: false, message: "Offer or profile not found." });
      continue;
    }
    const result = await sendApplication(offerId, "auto");
    items.push({
      offerId,
      title: offerId,
      score: null,
      ok: result.ok,
      message: result.ok ? "Sent to JobBoard (SIMULATED portal)." : result.error,
    });
  }

  revalidatePath("/applications");
  revalidatePath("/receipt");
  revalidatePath("/resume");
  const sent = items.filter((item) => item.ok).length;
  return {
    ok: true,
    message: sent > 0 ? `${sent} application(s) sent automatically.` : "Nothing was sent.",
    items,
  };
}

