// Auto mode, one run: the server recomputes the qualifying jobs (score ≥ threshold, no application yet, best first,
// max 5) — ids from the browser are never trusted. A resume the person already edited is sent as it is; otherwise a
// fresh one is drafted from verified facts. Used by "Send now" on /applications, by "Run now" and by the daily search
// (lib/daily-search-scheduler.ts → /api/internal/daily-run). Request-scoped: call it inside a request.
import { listApplications } from "./applications";
import type { AutoSendSummary } from "./daily-search";
import { getProfile } from "./profile";
import { autoCandidates, autoSendBlocker, MAX_AUTO_SENDS } from "./auto-send";
import { searchJobs } from "./jobs";
import { buildAndSaveResume } from "./resume-build";
import { getResume } from "./resumes";
import { sendApplication } from "./send-application";

export type AutoSendItem = { offerId: string; title: string; score: number | null; ok: boolean; message: string };

export type AutoSendResult = { ok: boolean; message?: string; items: AutoSendItem[]; threshold?: number };

export async function runAutoSend(): Promise<AutoSendResult> {
  const profile = await getProfile();
  if (!profile) return { ok: false, message: "Create your profile first.", items: [] };
  const threshold = profile.prefs.autoThreshold;
  if (profile.prefs.sendMode !== "auto") {
    return { ok: false, message: "Auto mode is off — switch it on in Preferences.", items: [], threshold };
  }
  const blocker = autoSendBlocker(profile);
  if (blocker) return { ok: false, message: blocker, items: [], threshold };

  const [search, applications] = await Promise.all([searchJobs(profile), listApplications()]);
  const sent = new Set(applications.map((application) => application.offerId));
  const candidates = autoCandidates(search.items, threshold, sent, MAX_AUTO_SENDS);
  if (candidates.length === 0) {
    return { ok: true, message: `No new job reached a match of ${threshold}.`, items: [], threshold };
  }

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
  const sentCount = items.filter((item) => item.ok).length;
  return {
    ok: true,
    message:
      sentCount === 0 ? "Nothing was sent." : sentCount === 1 ? "1 application sent automatically." : `${sentCount} applications sent automatically.`,
    items,
    threshold,
  };
}

/**
 * A search run with Auto mode: sends first (when Auto mode is on), so the report can list what was sent.
 * Returns null when Auto mode is off — the report then has no Auto mode section.
 */
export async function autoSendForRun(): Promise<AutoSendSummary | null> {
  const profile = await getProfile();
  if (!profile || profile.prefs.sendMode !== "auto") return null;
  const result = await runAutoSend();
  const threshold = result.threshold ?? profile.prefs.autoThreshold;
  if (!result.ok) return { threshold, sent: [], failed: [], blocked: result.message ?? "Auto mode could not run." };
  return {
    threshold,
    sent: result.items.filter((item) => item.ok).map((item) => ({ title: item.title, score: item.score })),
    failed: result.items.filter((item) => !item.ok).map((item) => ({ title: item.title, reason: item.message })),
  };
}
