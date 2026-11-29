"use server";

// Server Actions for /applications: simulate employer replies and run Auto mode now (send up to 5).
// Replies are SIMULATED (deterministic, see lib/simulated-replies.ts); sends go to the JobBoard MOCK API.
import { revalidatePath } from "next/cache";
import { addReply, listOpenApplications, simulatedWeeks } from "@/lib/applications";
import { runAutoSend, type AutoSendResult } from "@/lib/auto-send-run";
import { simulateReply } from "@/lib/simulated-replies";

export type ApplicationsActionResult = { ok: boolean; message?: string };

export type { AutoSendItem, AutoSendResult } from "@/lib/auto-send-run";

/** Plays one SIMULATED week: every open application gets one event (a reply or "no reply yet"). */
export async function simulateRepliesAction(): Promise<ApplicationsActionResult> {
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

/** "Send now" on the Auto mode card: the same run the daily search does (lib/auto-send-run.ts). */
export async function autoSendAction(): Promise<AutoSendResult> {
  const result = await runAutoSend();
  revalidatePath("/applications");
  revalidatePath("/receipt");
  revalidatePath("/resume");
  revalidatePath("/jobs");
  return result;
}
