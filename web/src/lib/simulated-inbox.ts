// SIMULATED employer emails for the demo inbox ("Connect email (demo)" on /applications).
// No real mailbox is read: a real version would use read-only Gmail/Outlook access and feed the same matcher
// (lib/email-match.ts). Every email produced here is stored with simulated = 1 and labelled SIMULATED in the UI.
//
// One sync = one simulated week. The outcome per application reuses the weighting of lib/simulated-replies.ts
// (deterministic by offer id + week, weighted by the match score; an offer only follows an interview).
// Emails are written in the language of the cover letter that was sent (Slovak or English).
// Some replies deliberately leave out the role title ("Your application"), as real ones often do, so the matcher
// has to ask the student to confirm: the first employer email in an empty inbox and ~25 % of the rest.
// Week 1 also brings one unrelated newsletter, which the matcher must leave alone.
// Pure module (no database, no randomness) — unit-tested in simulated-inbox.test.ts.
import type { ApplicationStatus } from "./applications";
import { normalizeText } from "./email-match";
import { simulateReply } from "./simulated-replies";

export type InboxSimApplication = {
  id: number;
  offerId: string;
  title: string;
  employer: string | null;
  status: ApplicationStatus;
  matchScore: number | null;
  letterLanguage: "sk" | "en" | null;
};

export type SimulatedEmail = {
  fromName: string;
  fromAddress: string;
  subject: string;
  body: string;
  receivedAt: string;
};

export const DIGEST_ADDRESS = "digest@jobboard.example";

type Stage = "interview" | "second-interview" | "offer" | "rejected";

function hash(input: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    value ^= input.charCodeAt(i);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value >>> 0;
}

const slug = (value: string): string => normalizeText(value).replace(/ /g, "-") || "employer";

function stageFor(application: InboxSimApplication, week: number): Stage | null {
  const current = application.status === "interview" ? "interview" : "sent";
  const reply = simulateReply(application.offerId, application.matchScore, week, current);
  if (reply.status === "offer") return "offer";
  if (reply.status === "rejected") return "rejected";
  if (reply.status === "interview") return current === "interview" ? "second-interview" : "interview";
  return null;
}

function slovakEmail(stage: Stage, employer: string, role: string | null): { subject: string; body: string } {
  const about = role ? `o pozíciu ${role} v spoločnosti ${employer}` : `o prácu v spoločnosti ${employer}`;
  const sign = `\n\nS pozdravom\nNábor ${employer}`;
  switch (stage) {
    case "interview":
      return {
        subject: role ? `Pozvánka na pohovor – ${role}` : "Pozvánka na pohovor",
        body: `Dobrý deň,\n\nďakujeme za Váš záujem ${about}. Radi by sme Vás pozvali na pohovor (online, 45 minút). Vyhovuje Vám budúci týždeň?${sign}`,
      };
    case "second-interview":
      return {
        subject: role ? `Druhé kolo pohovoru – ${role}` : "Druhé kolo pohovoru",
        body: `Dobrý deň,\n\nďakujeme za príjemný rozhovor. Tím by Vás rád pozval na druhé kolo pohovoru ${role ? `na pozíciu ${role}` : ""}.${sign}`,
      };
    case "offer":
      return {
        subject: role ? `Ponuka – ${role}` : "Ďalší krok",
        body: `Dobrý deň,\n\nradi by sme Vám ponúkli ${role ? `pozíciu ${role}` : "miesto v našom tíme"}. Návrh pracovnej zmluvy pošleme v najbližších dňoch.${sign}`,
      };
    case "rejected":
      return {
        subject: role ? `Vaša žiadosť – ${role}` : "Vaša žiadosť",
        body: `Dobrý deň,\n\nďakujeme za Váš záujem ${about}. Žiaľ, tentoraz sme Vás nevybrali a rozhodli sme sa pokračovať s iným kandidátom. Prajeme veľa úspechov.${sign}`,
      };
  }
}

function englishEmail(stage: Stage, employer: string, role: string | null): { subject: string; body: string } {
  const sign = `\n\nBest regards,\nRecruiting team, ${employer}`;
  const applied = role ? `for the ${role} position at ${employer}` : `to ${employer}`;
  switch (stage) {
    case "interview":
      return {
        subject: role ? `Interview invitation – ${role}` : "Your application",
        body: `Hello,\n\nthank you for applying ${applied}. We'd like to invite you to an interview (online, 45 minutes). Are you available next week?${sign}`,
      };
    case "second-interview":
      return {
        subject: role ? `Second interview – ${role}` : "Next step",
        body: `Hello,\n\nthank you for the conversation. The team would like a second interview ${role ? `for the ${role} position` : "with you"}.${sign}`,
      };
    case "offer":
      return {
        subject: role ? `Job offer – ${role}` : "Good news",
        body: `Hello,\n\nwe are pleased to offer you ${role ? `the ${role} position` : "a place in our team"}. The contract details follow in a separate email.${sign}`,
      };
    case "rejected":
      return {
        subject: role ? `Your application – ${role}` : "Your application",
        body: `Hello,\n\nthank you for applying ${applied}. Unfortunately, we decided to continue with other candidates this time. We wish you the best of luck.${sign}`,
      };
  }
}

export type SyncInput = {
  applications: readonly InboxSimApplication[];
  /** 1-based number of this sync (= simulated week). */
  week: number;
  /** Applications that already have an email waiting for confirmation — they get no new email this week. */
  pendingApplicationIds: ReadonlySet<number>;
  /** False while the inbox holds no employer email yet (the first one then leaves out the role). */
  inboxHasEmployerEmail: boolean;
  now: string;
};

/** The SIMULATED emails that arrive in one week. */
export function simulateInboxWeek(input: SyncInput): SimulatedEmail[] {
  const emails: SimulatedEmail[] = [];
  let hasEmployerEmail = input.inboxHasEmployerEmail;
  for (const application of input.applications) {
    if (application.status !== "sent" && application.status !== "interview") continue;
    if (input.pendingApplicationIds.has(application.id)) continue;
    const stage = stageFor(application, input.week);
    if (!stage) continue;
    const employer = application.employer?.trim() || "Hiring team";
    const vague = !hasEmployerEmail || hash(`${application.offerId}#vague#${input.week}`) % 100 < 25;
    const role = vague ? null : application.title;
    const text = application.letterLanguage === "sk" ? slovakEmail(stage, employer, role) : englishEmail(stage, employer, role);
    emails.push({
      fromName: application.letterLanguage === "sk" ? `Nábor ${employer}` : `${employer} Recruiting`,
      fromAddress: `jobs@${slug(employer)}.example`,
      subject: text.subject,
      body: text.body,
      receivedAt: input.now,
    });
    hasEmployerEmail = true;
  }
  if (input.week === 1) {
    emails.push({
      fromName: "JobBoard digest",
      fromAddress: DIGEST_ADDRESS,
      subject: "12 new IT jobs this week",
      body: "Hello,\n\nhere are this week's new IT jobs in Slovakia. Open JobBoard to see them.\n\nJobBoard (simulated portal)",
      receivedAt: input.now,
    });
  }
  return emails;
}
