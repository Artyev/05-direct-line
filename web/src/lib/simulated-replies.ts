// SIMULATED employer replies for the demo. Every press of "Simulate employer replies" = one simulated week.
// Deterministic: the same offer id and week always give the same outcome, so a screenshot and a rerun agree.
// Weighted by the match score; "offer" only follows an interview; "no reply" weeks are recorded too, and a
// later week can still bring a reply.
// Pure module (no database, no randomness) — unit-tested in simulated-replies.test.ts.
import type { ApplicationStatus } from "./applications";

export type ReplyOutcome = "interview" | "rejected" | "none";

export type SimulatedReply = {
  outcome: ReplyOutcome;
  /** Status the application moves to; null when there is no reply. */
  status: ApplicationStatus | null;
  title: string;
  body: string;
};

/** FNV-1a 32-bit hash — small, stable across runs and platforms. */
function hash(input: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    value ^= input.charCodeAt(i);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value >>> 0;
}

/** Bucket 0..99 derived from the offer id, the simulated week and the stage. */
function bucket(offerId: string, week: number, stage: "first" | "after-interview"): number {
  return hash(`${offerId}#${stage}#${week}`) % 100;
}

/**
 * Picks the outcome for one application.
 * score ≥ 70: interview 50 %, no reply 30 %, rejected 20 %.
 * score < 70: rejected 50 %, no reply 40 %, interview 10 %.
 * After an interview, the next reply is an offer 60 % of the time, otherwise a second interview.
 */
export function simulateReply(
  offerId: string,
  score: number | null,
  week = 1,
  current: "sent" | "interview" = "sent",
): SimulatedReply {
  const effective = score ?? 0;

  if (current === "interview") {
    const roll = bucket(offerId, week, "after-interview");
    if (roll < 60) {
      return {
        outcome: "interview",
        status: "offer",
        title: "Offer",
        body: "We enjoyed our conversation and would like to offer you the position. Details follow by e-mail.",
      };
    }
    return {
      outcome: "interview",
      status: "interview",
      title: "Second interview",
      body: "The team would like a short follow-up call to meet the rest of the engineers.",
    };
  }

  const roll = bucket(offerId, week, "first");
  if (effective >= 70) {
    if (roll < 50) {
      return {
        outcome: "interview",
        status: "interview",
        title: "Interview invitation",
        body: "We'd like to discuss your experience with the technologies in the offer. Are you available next week?",
      };
    }
    if (roll < 80) {
      return {
        outcome: "none",
        status: null,
        title: "No reply yet",
        body: "The employer has not replied yet. This is normal — many teams take a week or more.",
      };
    }
    return {
      outcome: "rejected",
      status: "rejected",
      title: "Application not selected",
      body: "Thank you for applying. We chose a candidate with more experience for this role.",
    };
  }

  if (roll < 50) {
    return {
      outcome: "rejected",
      status: "rejected",
      title: "Application not selected",
      body: "Thank you for applying. We chose a candidate whose profile matched the requirements more closely.",
    };
  }
  if (roll < 90) {
    return {
      outcome: "none",
      status: null,
      title: "No reply yet",
      body: "The employer has not replied yet. This is normal — many teams take a week or more.",
    };
  }
  return {
    outcome: "interview",
    status: "interview",
    title: "Interview invitation",
    body: "We'd like to discuss your experience with the technologies in the offer. Are you available next week?",
  };
}
