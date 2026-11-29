// Skills interview (pitch slide 6): the question queue, the quick-reply chips and the chat state are decided by
// CODE here; the LLM only reads free-text answers (interview-llm.ts) and code validates what it says.
// Pure module (no database, no Next.js) — unit-tested in interview.test.ts.
import type { ProfileSkill, SkillStatus } from "./matching";
import type { Actor, ProposalGroup } from "./proposals";
import { demandFor, focusReview } from "./proposal-priority";
import { sourceLabel } from "./source-label";
import { isObject } from "./value";

export type QuestionKind = "proposal" | "needs_review";

export type InterviewQuestion = {
  /** Stable id across requests: "p:<proposal id>" or "s:<skill key>". */
  id: string;
  kind: QuestionKind;
  /** Proposal id for kind "proposal", null for a profile skill. */
  proposalId: number | null;
  skillKey: string;
  skillName: string;
  evidence: string;
  sourceLabel: string;
  actor: Actor;
  question: string;
  /** Offers in the current job search that ask for this skill. */
  demand: number;
};

/** A decision the interview can save. "skip" leaves the item open. */
export type InterviewDecision = "verified" | "partial" | "no_experience";

const ACTOR_ORDER: Record<Actor, number> = { ai: 0, unclear: 1, user: 2 };

type ReviewSkill = Pick<ProfileSkill, "key" | "name" | "status" | "source_kind" | "source_ref" | "evidence">;

const needsReviewQuestion = (name: string) => `Your profile lists ${name}, but it is not confirmed yet. What did you do with it yourself?`;

/**
 * Every open proposal plus every profile skill waiting for review, as one queue:
 * most job demand first; on a tie AI-generated findings first (they need a decision most), then by name.
 * A skill that has both an open proposal and a needs_review row is asked once (the proposal, it has evidence).
 */
export function buildQueue(groups: ProposalGroup[], skills: ReviewSkill[], offers: Set<string>[]): InterviewQuestion[] {
  const ranked = focusReview(groups, offers, { showAll: true });
  const questions: InterviewQuestion[] = [];
  const seenKeys = new Set<string>();

  for (const group of ranked.groups) {
    for (const proposal of group.shown) {
      if (seenKeys.has(proposal.skillKey)) continue;
      seenKeys.add(proposal.skillKey);
      questions.push({
        id: `p:${proposal.id}`,
        kind: "proposal",
        proposalId: proposal.id,
        skillKey: proposal.skillKey,
        skillName: proposal.skillName,
        evidence: proposal.evidence,
        sourceLabel: sourceLabel({ source_kind: proposal.sourceKind, source_ref: proposal.sourceRef }),
        actor: proposal.actor,
        question: proposal.question,
        demand: proposal.demand,
      });
    }
  }

  for (const skill of skills) {
    if (skill.status !== "needs_review" || seenKeys.has(skill.key)) continue;
    seenKeys.add(skill.key);
    questions.push({
      id: `s:${skill.key}`,
      kind: "needs_review",
      proposalId: null,
      skillKey: skill.key,
      skillName: skill.name,
      evidence: skill.evidence ?? "",
      sourceLabel: sourceLabel({ source_kind: skill.source_kind, source_ref: skill.source_ref }),
      actor: "unclear",
      question: needsReviewQuestion(skill.name),
      demand: demandFor(skill.key, offers),
    });
  }

  return questions.sort(
    (a, b) =>
      b.demand - a.demand || ACTOR_ORDER[a.actor] - ACTOR_ORDER[b.actor] || a.skillName.localeCompare(b.skillName),
  );
}

const ACTOR_NOTES: Record<Actor, string> = {
  ai: " (written by the AI)",
  unclear: "",
  user: " (looks like your own work)",
};

/** The question as the bot asks it: what was found, where, who did it according to the source, then the question. */
export function questionBody(question: InterviewQuestion): string {
  const found = `${question.skillName} — found in ${question.sourceLabel}${ACTOR_NOTES[question.actor]}`;
  const evidence = question.evidence.trim() ? `\n“${question.evidence.trim()}”` : "";
  return `${found}${evidence}\n\n${question.question}`;
}

/** First question the student has not skipped in this interview, or null when the queue is done. */
export function nextQuestion(queue: InterviewQuestion[], skipped: ReadonlySet<string>): InterviewQuestion | null {
  return queue.find((question) => !skipped.has(question.id)) ?? null;
}

export function openingMessage(count: number): string {
  if (count === 0) {
    return "Nothing to confirm right now — your sources have no open findings. You can still tell me about new experience below, e.g. “add React, I built the frontend of my diploma project myself”.";
  }
  return `I found ${count} ${count === 1 ? "thing" : "things"} in your sources. A tool appearing in AI-assisted code is only a clue — tell me what YOU did. I'll ask one at a time; answer in your own words or use the buttons.`;
}

export const FOLLOW_UP_QUESTION = "What exactly did you do yourself — write it, run it, or debug it?";
export const DONE_MESSAGE =
  "That's everything for now. Keep it current: tell me when you learn or stop using something, e.g. “add React, I built the frontend myself” or “I no longer use PHP”.";
export const LLM_DOWN_ANSWER = "I couldn't understand that automatically — please pick one of the buttons.";
export const LLM_DOWN_UPDATE = "AI is unavailable — add the skill on My experience.";

// ---- Quick-reply chips (deterministic, no LLM) ----

export type ChipId = "did_myself" | "ran_debugged" | "no_experience" | "skip";

export const CHIPS: { id: ChipId; label: string }[] = [
  { id: "did_myself", label: "I did this myself" },
  { id: "ran_debugged", label: "I ran / debugged it" },
  { id: "no_experience", label: "No experience" },
  { id: "skip", label: "Skip" },
];

export type ChipOutcome =
  | { kind: "decision"; decision: InterviewDecision; contribution: string }
  | { kind: "skip" };

export function isChipId(value: string): value is ChipId {
  return CHIPS.some((chip) => chip.id === value);
}

export function chipOutcome(chip: ChipId): ChipOutcome {
  switch (chip) {
    case "did_myself":
      return { kind: "decision", decision: "verified", contribution: "I did this myself (confirmed in the skills interview)" };
    case "ran_debugged":
      return { kind: "decision", decision: "partial", contribution: "I ran and debugged it (confirmed in the skills interview)" };
    case "no_experience":
      return { kind: "decision", decision: "no_experience", contribution: "No hands-on experience (skills interview)" };
    case "skip":
      return { kind: "skip" };
  }
}

export function chipLabel(chip: ChipId): string {
  return CHIPS.find((entry) => entry.id === chip)?.label ?? chip;
}

const DECISION_LABELS: Record<SkillStatus, string> = {
  verified: "verified",
  partial: "partial",
  no_experience: "no experience",
  needs_review: "needs review",
};

/** "Saved: Docker — partial · 'ran the containers locally'" */
export function savedMessage(skillName: string, status: SkillStatus, contribution: string): string {
  const quote = contribution.trim() ? ` · ‘${contribution.trim()}’` : "";
  return `Saved: ${skillName} — ${DECISION_LABELS[status]}${quote}`;
}

export const statusLabel = (status: SkillStatus): string => DECISION_LABELS[status];

// ---- Transcript meta (stored as JSON next to each message; parsed defensively) ----

/** Exact profile_skills row before a save, so Undo can put it back. null = the row did not exist. */
export type SkillSnapshot = {
  name: string;
  key: string;
  status: SkillStatus;
  sourceKind: string;
  sourceRef: string | null;
  evidence: string | null;
  contribution: string | null;
  updatedAt: string;
} | null;

export type UndoInfo = { proposalId: number | null; skillKey: string; skillName: string; before: SkillSnapshot };

export type PendingUpdate = {
  action: "add" | "set_status";
  skill: string;
  status: InterviewDecision;
  contribution: string;
  /** The student's message, kept as evidence for a new skill. */
  text: string;
};

export type MessageMeta =
  | { type: "intro" }
  | { type: "question"; questionId: string; skillName: string; followUp: boolean }
  | { type: "answer"; questionId: string }
  | { type: "saved"; questionId: string | null; undo: UndoInfo; undone: boolean }
  | { type: "skipped"; questionId: string }
  | { type: "confirm"; update: PendingUpdate; state: "pending" | "confirmed" | "cancelled" }
  | { type: "info" };

const SKILL_STATUS_SET: readonly SkillStatus[] = ["verified", "partial", "needs_review", "no_experience"];
const DECISION_SET: readonly InterviewDecision[] = ["verified", "partial", "no_experience"];

const str = (value: unknown): string | null => (typeof value === "string" ? value : null);

function parseSnapshot(value: unknown): SkillSnapshot | undefined {
  if (value === null) return null;
  if (!isObject(value)) return undefined;
  const name = str(value.name);
  const key = str(value.key);
  const status = str(value.status);
  const sourceKind = str(value.sourceKind);
  const updatedAt = str(value.updatedAt);
  if (!name || !key || !sourceKind || !updatedAt || !SKILL_STATUS_SET.includes(status as SkillStatus)) return undefined;
  return {
    name,
    key,
    status: status as SkillStatus,
    sourceKind,
    sourceRef: str(value.sourceRef),
    evidence: str(value.evidence),
    contribution: str(value.contribution),
    updatedAt,
  };
}

function parseUndo(value: unknown): UndoInfo | null {
  if (!isObject(value)) return null;
  const skillKey = str(value.skillKey);
  const skillName = str(value.skillName) ?? skillKey ?? "";
  const before = parseSnapshot(value.before);
  const proposalId = typeof value.proposalId === "number" && Number.isInteger(value.proposalId) ? value.proposalId : null;
  if (!skillKey || before === undefined) return null;
  return { proposalId, skillKey, skillName, before };
}

function parseUpdate(value: unknown): PendingUpdate | null {
  if (!isObject(value)) return null;
  const action = value.action === "add" || value.action === "set_status" ? value.action : null;
  const skill = str(value.skill);
  const status = str(value.status);
  if (!action || !skill || !DECISION_SET.includes(status as InterviewDecision)) return null;
  return {
    action,
    skill,
    status: status as InterviewDecision,
    contribution: str(value.contribution) ?? "",
    text: str(value.text) ?? "",
  };
}

/** Stored meta JSON → typed meta; anything unknown or malformed becomes { type: "info" } (shown, never acted on). */
export function parseMeta(json: string | null): MessageMeta {
  if (!json) return { type: "info" };
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { type: "info" };
  }
  if (!isObject(raw)) return { type: "info" };
  const questionId = str(raw.questionId);
  switch (raw.type) {
    case "intro":
      return { type: "intro" };
    case "question":
      return questionId
        ? { type: "question", questionId, skillName: str(raw.skillName) ?? "", followUp: raw.followUp === true }
        : { type: "info" };
    case "answer":
      return questionId ? { type: "answer", questionId } : { type: "info" };
    case "skipped":
      return questionId ? { type: "skipped", questionId } : { type: "info" };
    case "saved": {
      const undo = parseUndo(raw.undo);
      return undo ? { type: "saved", questionId, undo, undone: raw.undone === true } : { type: "info" };
    }
    case "confirm": {
      const update = parseUpdate(raw.update);
      const state = raw.state === "confirmed" || raw.state === "cancelled" ? raw.state : "pending";
      return update ? { type: "confirm", update, state } : { type: "info" };
    }
    default:
      return { type: "info" };
  }
}

export type TranscriptEntry = { id: number; role: "bot" | "student"; body: string; meta: MessageMeta; createdAt: string };

export type ChatState = {
  started: boolean;
  /** The question waiting for an answer (null when none is open). */
  current: { questionId: string; skillName: string; followUp: boolean } | null;
  /** Questions skipped or given up in this interview: not asked again until the transcript is cleared. */
  skipped: Set<string>;
};

/** Derives where the interview stands from the transcript alone (the transcript is the state). */
export function chatState(entries: TranscriptEntry[]): ChatState {
  const skipped = new Set<string>();
  let current: ChatState["current"] = null;
  for (const entry of entries) {
    const meta = entry.meta;
    if (meta.type === "question") {
      current = { questionId: meta.questionId, skillName: meta.skillName, followUp: meta.followUp };
    } else if (meta.type === "skipped") {
      skipped.add(meta.questionId);
      if (current?.questionId === meta.questionId) current = null;
    } else if (meta.type === "saved" && meta.questionId && current?.questionId === meta.questionId) {
      current = null;
    }
  }
  return { started: entries.length > 0, current, skipped };
}

/** An unclear answer gets one follow-up; a second unclear answer leaves the item open and moves on. */
export function afterUnclear(followUpAsked: boolean): "follow_up" | "give_up" {
  return followUpAsked ? "give_up" : "follow_up";
}
