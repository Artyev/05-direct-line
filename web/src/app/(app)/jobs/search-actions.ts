"use server";

// "Run now" for the daily search (Jobs page). The same run the scheduler does at the daily time.
import { revalidatePath } from "next/cache";
import { runDailySearch } from "@/lib/daily-search-run";

export type RunNowResult = { ok: boolean; message?: string; runId?: number };

export async function runSearchNowAction(): Promise<RunNowResult> {
  try {
    const result = runDailySearch("manual");
    if (!result.ok) return { ok: false, message: result.error };
    revalidatePath("/jobs");
    revalidatePath("/reports");
    return { ok: true, message: result.subject, runId: result.runId };
  } catch {
    return { ok: false, message: "The search could not run. Try again." };
  }
}
