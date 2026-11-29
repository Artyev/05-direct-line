// Matches an inbox email to one of the student's applications and classifies it (interview / rejected / offer).
// Pure module (no database, no LLM) — unit-tested in email-match.test.ts. Used by the SIMULATED demo inbox;
// a real version would run the same code over emails read with read-only Gmail/Outlook access.
//
// Rules (text is normalised: lower case, diacritics removed, punctuation → spaces):
// 1. Employer: every significant word of the employer name (legal suffixes such as s.r.o. / a.s. dropped) must occur
//    in the sender name, sender address, subject or body. No employer match → confidence "none".
// 2. Role: share of significant title words (junior / senior / m/ž … dropped) found in the subject or body;
//    ≥ 60 % counts as a role match.
// 3. "exact" only when exactly one application has the best role match among the employer matches — it is applied
//    automatically. One employer match without a role word, or several applications tied → "likely": shown as
//    "Needs your confirmation", never applied automatically.
// 4. Kind from keywords (English + Slovak), checked in the order rejected → offer → interview, because a rejection
//    often says "we cannot offer you" and an offer often mentions the interview. Nothing found → "other".
export type EmailKind = "interview" | "rejected" | "offer" | "other";
export const EMAIL_KINDS: readonly EmailKind[] = ["interview", "rejected", "offer", "other"];

export type Confidence = "exact" | "likely" | "none";

export type MatchableEmail = {
  id: number;
  fromName: string | null;
  fromAddress: string | null;
  subject: string;
  body: string;
};

export type MatchableApplication = { id: number; title: string; employer: string | null };

export type EmailMatch = {
  /** The application to update: set only for "exact", or for "likely" with a single candidate (as a suggestion). */
  applicationId: number | null;
  /** Every application the email could belong to (for the confirmation buttons). */
  candidateIds: number[];
  kind: EmailKind;
  confidence: Confidence;
  reason: string;
};

const ROLE_MATCH_SHARE = 0.6;

const LEGAL_WORDS = new Set([
  "s", "r", "o", "sro", "a", "as", "spol", "k", "ks", "v", "gmbh", "ltd", "inc", "se", "plc", "llc", "ag", "co",
  "slovakia", "slovensko", "group",
]);

const GENERIC_ROLE_WORDS = new Set([
  "junior", "senior", "medior", "mid", "lead", "intern", "trainee", "absolvent", "graduate", "m", "z", "f", "h", "d",
  "the", "and", "for", "of", "a", "an", "in", "pre", "na", "s", "so", "v", "do", "with", "remote", "hybrid",
  "full", "part", "time", "it",
]);

const KEYWORDS: { kind: Exclude<EmailKind, "other">; phrases: string[] }[] = [
  {
    kind: "rejected",
    phrases: [
      "unfortunately", "not selected", "not been selected", "decided not to", "other candidates", "not moving forward",
      "not be moving forward", "zial", "nevybrali", "nebudeme pokracovat", "inym kandidatom", "ineho kandidata",
    ],
  },
  {
    kind: "offer",
    phrases: ["pleased to offer", "offer you the", "job offer", "offer of employment", "ponukli", "ponuknut", "pracovnej zmluvy"],
  },
  { kind: "interview", phrases: ["interview", "pohovor", "pozvanka", "pozvat", "pozvali", "stretnutie"] },
];

/** Lower case, no diacritics, only [a-z0-9] words separated by single spaces. */
export function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const words = (value: string | null | undefined): string[] => normalizeText(value).split(" ").filter(Boolean);

export function employerWords(employer: string | null): string[] {
  return [...new Set(words(employer).filter((word) => word.length >= 2 && !LEGAL_WORDS.has(word)))];
}

export function roleWords(title: string): string[] {
  return [...new Set(words(title).filter((word) => word.length >= 2 && !GENERIC_ROLE_WORDS.has(word)))];
}

export function classifyKind(subject: string, body: string): EmailKind {
  const text = ` ${normalizeText(`${subject} ${body}`)} `;
  for (const { kind, phrases } of KEYWORDS) {
    if (phrases.some((phrase) => text.includes(` ${phrase}`))) return kind;
  }
  return "other";
}

type Scored = { application: MatchableApplication; share: number; found: string[] };

export function matchEmail(email: MatchableEmail, applications: readonly MatchableApplication[]): EmailMatch {
  const kind = classifyKind(email.subject, email.body);
  const everywhere = new Set(words(`${email.fromName ?? ""} ${email.fromAddress ?? ""} ${email.subject} ${email.body}`));
  const content = new Set(words(`${email.subject} ${email.body}`));

  const byEmployer = applications.filter((application) => {
    const required = employerWords(application.employer);
    return required.length > 0 && required.every((word) => everywhere.has(word));
  });
  if (byEmployer.length === 0) {
    return { applicationId: null, candidateIds: [], kind, confidence: "none", reason: "No employer you applied to is named in this email." };
  }

  const scored: Scored[] = byEmployer.map((application) => {
    const role = roleWords(application.title);
    const found = role.filter((word) => content.has(word));
    return { application, share: role.length > 0 ? found.length / role.length : 0, found };
  });
  const best = Math.max(...scored.map((entry) => entry.share));
  const employerName = byEmployer[0].employer ?? "";

  if (best >= ROLE_MATCH_SHARE) {
    const top = scored.filter((entry) => entry.share === best);
    if (top.length === 1) {
      const { application, found } = top[0];
      return {
        applicationId: application.id,
        candidateIds: [application.id],
        kind,
        confidence: "exact",
        reason: `Employer “${employerName}” and role words “${found.join(", ")}” found in the email.`,
      };
    }
    return {
      applicationId: null,
      candidateIds: top.map((entry) => entry.application.id),
      kind,
      confidence: "likely",
      reason: `You applied to ${top.length} roles at “${employerName}” that match this email equally — please choose.`,
    };
  }

  const candidateIds = byEmployer.map((application) => application.id);
  return {
    applicationId: candidateIds.length === 1 ? candidateIds[0] : null,
    candidateIds,
    kind,
    confidence: "likely",
    reason:
      candidateIds.length === 1
        ? `Employer “${employerName}” is named, but the email does not mention the role — please confirm.`
        : `You applied to ${candidateIds.length} roles at “${employerName}” and the email does not say which — please choose.`,
  };
}

export type InboxState = MatchableEmail & { applicationId: number | null; dismissed: boolean };

export type PlannedEmail<E extends InboxState> = { email: E; match: EmailMatch };

export type InboxPlan<E extends InboxState> = {
  /** "exact" matches — safe to apply automatically. */
  apply: PlannedEmail<E>[];
  /** "likely" matches — shown as "Needs your confirmation". */
  confirm: PlannedEmail<E>[];
  /** No application found. */
  unrelated: PlannedEmail<E>[];
};

/**
 * Splits the not-yet-handled emails into apply / confirm / unrelated. Emails already applied to an application
 * (applicationId set) or dismissed are skipped, and an email id seen twice is planned once — so running the
 * matcher again never applies the same email twice.
 */
export function planInbox<E extends InboxState>(emails: readonly E[], applications: readonly MatchableApplication[]): InboxPlan<E> {
  const plan: InboxPlan<E> = { apply: [], confirm: [], unrelated: [] };
  const seen = new Set<number>();
  for (const email of emails) {
    if (seen.has(email.id)) continue;
    seen.add(email.id);
    if (email.applicationId !== null || email.dismissed) continue;
    const match = matchEmail(email, applications);
    const entry = { email, match };
    if (match.confidence === "exact") plan.apply.push(entry);
    else if (match.confidence === "likely") plan.confirm.push(entry);
    else plan.unrelated.push(entry);
  }
  return plan;
}

/** The application status an email moves to; "other" keeps the status. */
export function statusForKind(kind: EmailKind): "interview" | "rejected" | "offer" | null {
  return kind === "other" ? null : kind;
}
