"use server";

// Server Actions for the SIMULATED demo inbox and the opt-in cohort on /applications.
// Connect / sync / disconnect the demo inbox, confirm or dismiss an email the matcher was unsure about,
// and toggle "share my outcomes" (the cohort itself is SIMULATED, see lib/cohort-sim.ts).
// Every form value is validated here; a bad value answers with a message, never a crash.
import { revalidatePath } from "next/cache";
import { getApplication } from "@/lib/applications";
import { applyEmailToApplication, dismissInboxEmail, findInboxEmail } from "@/lib/inbox";
import { syncInbox } from "@/lib/inbox-sync";
import { classifyKind } from "@/lib/email-match";
import { deleteSetting, getSetting, setSetting } from "@/lib/settings";
import { formText } from "@/lib/value";

export type InboxActionResult = { ok: boolean; message?: string };

function refresh() {
  revalidatePath("/applications");
  revalidatePath("/receipt");
}

function positiveInt(value: string): number | null {
  if (!/^\d{1,9}$/.test(value)) return null;
  const parsed = Number.parseInt(value, 10);
  return parsed > 0 ? parsed : null;
}

async function runSync(): Promise<InboxActionResult> {
  try {
    const summary = await syncInbox();
    refresh();
    const parts = [`${summary.received} new email(s)`, `${summary.applied} matched automatically`];
    if (summary.toConfirm > 0) parts.push(`${summary.toConfirm} need your confirmation`);
    return { ok: true, message: `SIMULATED week ${summary.week}: ${parts.join(" · ")}.` };
  } catch {
    return { ok: false, message: "Sync failed. Try again — emails already matched stay matched." };
  }
}

export async function connectEmailAction(): Promise<InboxActionResult> {
  setSetting("email_connected", "1");
  return runSync();
}

export async function syncEmailAction(): Promise<InboxActionResult> {
  if (getSetting("email_connected") !== "1") return { ok: false, message: "Connect the demo inbox first." };
  return runSync();
}

export async function disconnectEmailAction(): Promise<InboxActionResult> {
  deleteSetting("email_connected");
  refresh();
  return { ok: true, message: "Demo inbox disconnected. Matched emails stay in the history." };
}

export async function assignEmailAction(_prev: InboxActionResult, formData: FormData): Promise<InboxActionResult> {
  const emailId = positiveInt(formText(formData, "emailId"));
  const applicationId = positiveInt(formText(formData, "applicationId"));
  if (emailId === null || applicationId === null) return { ok: false, message: "Invalid email or application." };
  const email = findInboxEmail(emailId);
  if (!email) return { ok: false, message: "This email no longer exists." };
  const application = await getApplication(applicationId);
  if (!application) return { ok: false, message: "This application no longer exists." };
  const kind = email.matchKind ?? classifyKind(email.subject, email.body);
  const done = applyEmailToApplication(emailId, applicationId, kind, `Assigned by you to ${application.title}.`);
  if (!done) return { ok: false, message: "This email was already handled." };
  refresh();
  return { ok: true, message: `Added to ${application.title}.` };
}

export async function dismissEmailAction(_prev: InboxActionResult, formData: FormData): Promise<InboxActionResult> {
  const emailId = positiveInt(formText(formData, "emailId"));
  if (emailId === null) return { ok: false, message: "Invalid email." };
  if (!dismissInboxEmail(emailId)) return { ok: false, message: "This email was already handled." };
  refresh();
  return { ok: true, message: "Marked as not about your applications." };
}

export async function setCohortOptInAction(_prev: InboxActionResult, formData: FormData): Promise<InboxActionResult> {
  const value = formText(formData, "optIn");
  if (value !== "on" && value !== "off") return { ok: false, message: "Invalid choice." };
  if (value === "on") setSetting("cohort_opt_in", "1");
  else deleteSetting("cohort_opt_in");
  refresh();
  return { ok: true, message: value === "on" ? "You are sharing outcomes (SIMULATED cohort)." : "Sharing is off." };
}
