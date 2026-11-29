// In-process scheduler for the daily search (FigJam: "once a day at 20:00"). Started from instrumentation.ts when
// the Node.js server starts; checks every minute whether today's run is due. It only runs while JobMaxxer itself is
// running on this computer — the UI says so. DL_SCHEDULER=off disables it (e.g. for tests or a shared server).
// With Auto mode on, a due run also sends qualifying jobs (max 5) through /api/internal/daily-run.
import { isRunDue, searchTimeOrDefault } from "./daily-search";
import { runDailySearch } from "./daily-search-run";
import { getProfileNow } from "./profile";
import { latestRunState } from "./search-runs";
import { INTERNAL_KEY_HEADER, internalKey } from "./internal-key";
import { getSetting } from "./settings";

const CHECK_EVERY_MS = 60_000;
const state = globalThis as typeof globalThis & {
  __jobmaxxerScheduler?: ReturnType<typeof setInterval>;
  __jobmaxxerRunInFlight?: boolean;
};

/**
 * With Auto mode on, the run goes through this server's own /api/internal/daily-run, because drafting and sending
 * need a request scope. If that call fails, the search still runs and the report says nothing was sent.
 */
async function scheduledRun(now: Date): Promise<void> {
  const profile = getProfileNow();
  if (profile?.prefs.sendMode !== "auto") {
    runDailySearch("schedule", now);
    return;
  }
  try {
    const response = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/internal/daily-run`, {
      method: "POST",
      headers: { [INTERNAL_KEY_HEADER]: internalKey() },
      signal: AbortSignal.timeout(5 * 60_000),
    });
    if (response.ok) return;
    console.error(`[daily search] auto run answered HTTP ${response.status}; running the search without sending.`);
  } catch (error) {
    console.error("[daily search] auto run failed:", error instanceof Error ? error.message : error);
  }
  runDailySearch("schedule", now, {
    threshold: profile.prefs.autoThreshold,
    sent: [],
    failed: [],
    blocked: "the automatic send could not run this time — open Applications to send now",
  });
}

/** One check: runs today's search when it is due. Errors are logged, never thrown into the server. */
export async function checkDailySearch(now = new Date()): Promise<void> {
  if (state.__jobmaxxerRunInFlight) return;
  try {
    if (getSetting("search_enabled") === "0" || !getProfileNow()) return;
    const time = searchTimeOrDefault(getSetting("search_time"));
    if (!isRunDue(now, time, latestRunState()?.runAt ?? null)) return;
    state.__jobmaxxerRunInFlight = true;
    await scheduledRun(now);
  } catch (error) {
    console.error("[daily search] scheduled run failed:", error instanceof Error ? error.message : error);
  } finally {
    state.__jobmaxxerRunInFlight = false;
  }
}

export function startDailySearchScheduler(): void {
  if (state.__jobmaxxerScheduler || process.env.DL_SCHEDULER === "off") return;
  internalKey();
  void checkDailySearch();
  state.__jobmaxxerScheduler = setInterval(() => void checkDailySearch(), CHECK_EVERY_MS);
  state.__jobmaxxerScheduler.unref?.();
}
