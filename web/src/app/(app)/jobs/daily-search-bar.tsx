// Jobs header: when the daily search runs, when it last ran, a link to its report, and "Run now".
// Server component (reads settings and the latest run).
import Link from "next/link";
import { formatDateTime } from "@/lib/format";
import { OFFERS_SNAPSHOT } from "@/lib/job-display";
import { searchTimeOrDefault } from "@/lib/daily-search";
import { listSearchRuns } from "@/lib/search-runs";
import { readSettings } from "@/lib/settings";
import { RunNowButton } from "./run-now-button";

export async function DailySearchBar() {
  const [settings, runs] = await Promise.all([readSettings(), listSearchRuns(1)]);
  const last = runs[0] ?? null;
  const schedule =
    settings.search_enabled === "0" ? "Daily search off" : `Daily search at ${searchTimeOrDefault(settings.search_time)}`;
  return (
    <div className="flex items-start gap-4">
      <div className="text-right text-sm text-slate-600">
        <p>
          {schedule} ·{" "}
          <Link href="/onboarding?step=3" className="underline underline-offset-2">
            change
          </Link>
        </p>
        <p className="text-xs text-slate-500">
          {last ? (
            <>
              Last run {formatDateTime(last.runAt)} ({last.trigger === "schedule" ? "scheduled" : "manual"}) ·{" "}
              <Link href={`/reports?id=${last.id}`} className="underline underline-offset-2">
                report
              </Link>
            </>
          ) : (
            "No search has run yet"
          )}{" "}
          · offers snapshot {OFFERS_SNAPSHOT}
        </p>
      </div>
      <RunNowButton />
    </div>
  );
}
