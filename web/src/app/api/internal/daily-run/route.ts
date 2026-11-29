// POST /api/internal/daily-run — the scheduled daily search with Auto mode, called only by this server's own
// scheduler (lib/daily-search-scheduler.ts) with a per-process key. It runs inside a request so Auto mode can draft
// resumes and send them to JobBoard over HTTP exactly like "Send now" does.
import { NextResponse } from "next/server";
import { autoSendForRun } from "@/lib/auto-send-run";
import { runDailySearch } from "@/lib/daily-search-run";
import { INTERNAL_KEY_HEADER, isInternalKey } from "@/lib/internal-key";

export async function POST(request: Request) {
  if (!isInternalKey(request.headers.get(INTERNAL_KEY_HEADER))) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }
  try {
    const autoSend = await autoSendForRun();
    const result = runDailySearch("schedule", new Date(), autoSend);
    return NextResponse.json(result, { status: result.ok ? 200 : 409 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The scheduled run failed." },
      { status: 500 },
    );
  }
}
