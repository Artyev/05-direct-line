// One quiet line under the Jobs header: when the daily search runs, its last report, and "Run now".
// Server component (reads settings and the latest run); schedule changes live in /preferences.
import Link from "next/link";
import { formatDateTime } from "@/lib/format";
import { OFFERS_SNAPSHOT } from "@/lib/job-display";
import { searchTimeOrDefault } from "@/lib/daily-search";
import { listSearchRuns } from "@/lib/search-runs";
import { readSettings } from "@/lib/settings";
import { getProfile } from "@/lib/profile";
import { RunNowButton } from "./run-now-button";

export async function DailySearchBar() {
  const [settings, runs, profile] = await Promise.all([readSettings(), listSearchRuns(1), getProfile()]);
  const auto = profile?.prefs.sendMode === "auto" ? ` · auto-sends at ${profile.prefs.autoThreshold}+` : "";
  const last = runs[0] ?? null;
  const schedule =
    settings.search_enabled === "0" ? "Daily search is off" : `Daily search runs at ${searchTimeOrDefault(settings.search_time)}`;
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
      <p>
        <span className="font-medium text-slate-900">
          {schedule}
          {settings.search_enabled === "0" ? "" : auto}
        </span>
        {last ? (
          <>
            {" · last "}
            <Link href={`/reports?id=${last.id}`} className="text-blue-700 underline underline-offset-2">
              report
            </Link>{" "}
            {formatDateTime(last.runAt)}
          </>
        ) : (
          " · no search has run yet"
        )}
        <span className="text-slate-500"> · offers from the {OFFERS_SNAPSHOT} snapshot</span>
      </p>
      <RunNowButton />
    </div>
  );
}
