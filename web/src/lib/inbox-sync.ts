// One "Sync" of the SIMULATED demo inbox: generate this week's employer emails (lib/simulated-inbox.ts), store them,
// then run the matcher (lib/email-match.ts) over every unhandled email and apply the exact matches.
// Likely matches wait for the student's confirmation; unrelated emails are left alone.
// Server-only (database). Called from the /applications Server Actions.
import { listApplications, type Application } from "./applications";
import { planInbox, type MatchableApplication } from "./email-match";
import { applyEmailToApplication, insertInboxEmail, readInboxEmails } from "./inbox";
import { getSetting, setSetting } from "./settings";
import { DIGEST_ADDRESS, simulateInboxWeek } from "./simulated-inbox";
import { listSnapshots } from "./snapshots";

export type SyncSummary = { week: number; received: number; applied: number; toConfirm: number };

const matchable = (applications: readonly Application[]): MatchableApplication[] =>
  applications.map((application) => ({ id: application.id, title: application.title, employer: application.employer }));

/** Applies every exact match among the unhandled emails. Returns how many were applied and how many wait. */
export function applyExactMatches(applications: readonly Application[]): { applied: number; toConfirm: number } {
  const plan = planInbox(readInboxEmails(), matchable(applications));
  let applied = 0;
  for (const { email, match } of plan.apply) {
    if (match.applicationId === null) continue;
    if (applyEmailToApplication(email.id, match.applicationId, match.kind, `Matched automatically: ${match.reason}`)) applied += 1;
  }
  return { applied, toConfirm: plan.confirm.length };
}

export async function syncInbox(now = new Date()): Promise<SyncSummary> {
  const [applications, snapshots] = await Promise.all([listApplications(), listSnapshots()]);
  const languages = new Map(snapshots.map((snapshot) => [snapshot.applicationId, snapshot.letterLanguage]));
  const previous = Number.parseInt(getSetting("email_sync_count") ?? "0", 10);
  const week = (Number.isInteger(previous) && previous > 0 ? previous : 0) + 1;

  const existing = readInboxEmails();
  const pending = planInbox(existing, matchable(applications)).confirm.flatMap((entry) => entry.match.candidateIds);
  const emails = simulateInboxWeek({
    applications: applications.map((application) => ({
      id: application.id,
      offerId: application.offerId,
      title: application.title,
      employer: application.employer,
      status: application.status,
      matchScore: application.matchScore,
      letterLanguage: languages.get(application.id) ?? null,
    })),
    week,
    pendingApplicationIds: new Set(pending),
    inboxHasEmployerEmail: existing.some((email) => email.fromAddress !== DIGEST_ADDRESS),
    now: now.toISOString(),
  });
  for (const email of emails) insertInboxEmail({ ...email, simulated: true });

  const { applied, toConfirm } = applyExactMatches(applications);
  setSetting("email_sync_count", String(week));
  setSetting("email_synced_at", now.toISOString());
  return { week, received: emails.length, applied, toConfirm };
}
