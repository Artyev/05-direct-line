// In-process scheduler for the daily search (FigJam: "once a day at 20:00"). Started from instrumentation.ts when
// the Node.js server starts; checks every minute whether today's run is due. It only runs while JobMaxxer itself is
// running on this computer — the UI says so. DL_SCHEDULER=off disables it (e.g. for tests or a shared server).
import { isRunDue, searchTimeOrDefault } from "./daily-search";
import { runDailySearch } from "./daily-search-run";
import { getProfileNow } from "./profile";
import { latestRunState } from "./search-runs";
import { getSetting } from "./settings";

const CHECK_EVERY_MS = 60_000;
const state = globalThis as typeof globalThis & { __jobmaxxerScheduler?: ReturnType<typeof setInterval> };

/** One check: runs today's search when it is due. Errors are logged, never thrown into the server. */
export function checkDailySearch(now = new Date()): void {
  try {
    if (getSetting("search_enabled") === "0" || !getProfileNow()) return;
    const time = searchTimeOrDefault(getSetting("search_time"));
    if (isRunDue(now, time, latestRunState()?.runAt ?? null)) runDailySearch("schedule", now);
  } catch (error) {
    console.error("[daily search] scheduled run failed:", error instanceof Error ? error.message : error);
  }
}

export function startDailySearchScheduler(): void {
  if (state.__jobmaxxerScheduler || process.env.DL_SCHEDULER === "off") return;
  checkDailySearch();
  state.__jobmaxxerScheduler = setInterval(() => checkDailySearch(), CHECK_EVERY_MS);
  state.__jobmaxxerScheduler.unref?.();
}
