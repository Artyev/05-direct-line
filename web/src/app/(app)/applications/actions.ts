"use server";

// Server Actions for /applications: simulate employer replies and run Auto mode (prepare & send up to 5).
// Replies are SIMULATED (deterministic, see lib/simulated-replies.ts); sends go to the JobBoard MOCK API.
import { revalidatePath } from "next/cache";
import { addReply, listApplications, listOpenApplications, simulatedWeeks } from "@/lib/applications";
import { autoCandidates, autoSendBlocker, MAX_AUTO_SENDS } from "@/lib/auto-send";
import { searchJobs } from "@/lib/jobs";
import { getProfile } from "@/lib/profile";
import { buildAndSaveResume } from "@/lib/resume-build";
import { getResume } from "@/lib/resumes";
import { sendApplication } from "@/lib/send-application";
import { simulateReply } from "@/lib/simulated-replies";

export type ApplicationsActionResult = { ok: boolean; message?: string };

export type AutoSendItem = { offerId: string; title: string; score: number | null; ok: boolean; message: string };

export type AutoSendResult = { ok: boolean; message?: string; items: AutoSendItem[] };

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

/**
 * Auto mode: the server recomputes the qualifying jobs (score ≥ threshold, no application yet, best first, max 5)
 * — ids posted by the browser are never trusted. A resume the person already edited is sent as it is;
 * otherwise a fresh one is drafted from verified facts. Every outcome is reported with the job title.
 */
export async function autoSendAction(): Promise<AutoSendResult> {
  const profile = await getProfile();
  if (!profile) return { ok: false, message: "Create your profile first.", items: [] };
  if (profile.prefs.sendMode !== "auto") {
    return { ok: false, message: "Auto mode is off — switch it on in Preferences.", items: [] };
  }
  const blocker = autoSendBlocker(profile);
  if (blocker) return { ok: false, message: blocker, items: [] };

  const [search, applications] = await Promise.all([searchJobs(profile), listApplications()]);
  const sent = new Set(applications.map((application) => application.offerId));
  const candidates = autoCandidates(search.items, profile.prefs.autoThreshold, sent, MAX_AUTO_SENDS);
  if (candidates.length === 0) return { ok: false, message: "No job qualifies right now.", items: [] };

  const items: AutoSendItem[] = [];
  for (const job of candidates) {
    const ready = (await getResume(job.id)) ?? (await buildAndSaveResume(job.id));
    if (!ready) {
      items.push({ offerId: job.id, title: job.title, score: job.score, ok: false, message: "Offer or profile not found." });
      continue;
    }
    const result = await sendApplication(job.id, "auto");
    items.push({
      offerId: job.id,
      title: job.title,
      score: job.score,
      ok: result.ok,
      message: result.ok ? "Sent to JobBoard (SIMULATED portal)." : result.error,
    });
  }

  revalidatePath("/applications");
  revalidatePath("/receipt");
  revalidatePath("/resume");
  revalidatePath("/jobs");
  const sentCount = items.filter((item) => item.ok).length;
  return {
    ok: true,
    message:
      sentCount === 0 ? "Nothing was sent." : sentCount === 1 ? "1 application sent automatically." : `${sentCount} applications sent automatically.`,
    items,
  };
}
