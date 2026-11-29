"use server";

// "Run now" for the daily search (Jobs page). The same run the scheduler does at the daily time: with Auto mode on,
// qualifying jobs are sent first (lib/auto-send-run.ts) and the report lists them.
import { revalidatePath } from "next/cache";
import { autoSendForRun } from "@/lib/auto-send-run";
import { runDailySearch } from "@/lib/daily-search-run";

export type RunNowResult = { ok: boolean; message?: string; runId?: number };

export async function runSearchNowAction(): Promise<RunNowResult> {
  try {
    const autoSend = await autoSendForRun();
    const result = runDailySearch("manual", new Date(), autoSend);
    if (!result.ok) return { ok: false, message: result.error };
    revalidatePath("/jobs");
    revalidatePath("/reports");
    if (autoSend && autoSend.sent.length > 0) {
      revalidatePath("/applications");
      revalidatePath("/receipt");
    }
    return { ok: true, message: result.subject, runId: result.runId };
  } catch {
    return { ok: false, message: "The search could not run. Try again." };
  }
}
