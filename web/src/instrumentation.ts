// Runs once when a Next.js server starts: starts the daily search scheduler (Node.js runtime only, not during build).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { startDailySearchScheduler } = await import("./lib/daily-search-scheduler");
    startDailySearchScheduler();
  }
}
