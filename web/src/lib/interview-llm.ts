// Skills interview: the two LLM tasks (read a free-text answer, read a "keep it current" update) and the CODE
// checks that decide what the LLM's answer is allowed to mean. The LLM never saves anything by itself.
// The llm function is injectable so tests never touch the network.
import { chatJson, type LlmResult } from "./llm";
import type { InterviewDecision, PendingUpdate } from "./interview";
import { asText, collapseWhitespace, isObject } from "./value";

export type LlmFn = <T>(system: string, user: string, validate: (value: unknown) => T | null) => Promise<LlmResult<T>>;

export type Classification = {
  decision: InterviewDecision | "unclear";
  /** One sentence in the student's words (≤ 200 chars). */
  contribution: string;
  reason: string;
};

/** Typed failure: the caller shows a fixed message and falls back to the buttons. */
export type LlmUnavailable = { ok: false; error: "llm_unavailable"; detail: string };

export type ClassifyResult = { ok: true; classification: Classification } | LlmUnavailable;

export type SkillUpdate = Omit<PendingUpdate, "text">;

export type UpdateResult =
  | { ok: true; update: SkillUpdate }
  | { ok: true; update: null; reason: string }
  | LlmUnavailable;

export type QuestionContext = { skillName: string; question: string; evidence: string; actor: string };

const MAX_CONTRIBUTION = 200;
const MAX_SKILL = 60;
const DECISIONS: readonly InterviewDecision[] = ["verified", "partial", "no_experience"];

// ---- Answer classification ----

const CLASSIFY_PROMPT = [
  "You read a junior developer's answer in a skills interview and decide what they PERSONALLY did with one skill.",
  'decision: "verified" = they wrote / built / configured it themselves;',
  '"partial" = they ran, used, debugged or changed it, but someone or an AI wrote the core;',
  '"no_experience" = they did not work with it themselves (e.g. the AI did it and they did not touch it);',
  '"unclear" = the answer does not say what they did.',
  "contribution: ONE sentence in the student's own words (at most 200 characters), empty when unclear.",
  "reason: a short explanation of the decision.",
  'Answer as JSON: {"decision":"verified|partial|no_experience|unclear","contribution":"...","reason":"..."}',
].join(" ");

/** Explicit denial: the student says they did not do it, or that the AI did. */
const DENIAL = /\b(?:never|didn'?t|did not|haven'?t|have not|wasn'?t me|not me|no experience)\b|\b(?:ai|claude|copilot|chatgpt|codex|the model|the assistant)\s+(?:wrote|did|generated|made|created|built|implemented)\b/i;

/** The student names something they did themselves: "I ran …", "I debugged …". */
const OWN_ACTION = /\bI\s+(?:also\s+|then\s+|only\s+|just\s+)?(?:ran|run|debugged|debug|tested|test|fixed|fix|changed|configured|reviewed|deployed|wrote|write|built|build|set up|modified|adjusted|edited|tweaked|added|used|integrated|refactored)\b/i;

/**
 * Code rules over the LLM's classification (the LLM may be wrong; these never are):
 * 1. Unknown decision → "unclear".
 * 2. verified / partial need a contribution of ≥ 3 characters, otherwise "unclear".
 * 3. Denial rule — when the answer contains an explicit denial ("never", "didn't", "AI wrote", "AI did it"):
 *    with an own action ("I ran…", "I debugged…") the decision is at most "partial";
 *    without one, a verified / partial decision becomes "no_experience".
 */
export function validateClassification(raw: unknown, answer: string): Classification {
  const value = isObject(raw) ? raw : {};
  const contribution = collapseWhitespace(asText(value.contribution)).slice(0, MAX_CONTRIBUTION);
  const reason = collapseWhitespace(asText(value.reason)).slice(0, 300);
  let decision: Classification["decision"] = DECISIONS.includes(value.decision as InterviewDecision)
    ? (value.decision as InterviewDecision)
    : "unclear";

  if ((decision === "verified" || decision === "partial") && contribution.length < 3) decision = "unclear";

  if (DENIAL.test(answer) && (decision === "verified" || decision === "partial")) {
    if (!OWN_ACTION.test(answer)) decision = "no_experience";
    else if (decision === "verified") decision = "partial";
  }

  return { decision, contribution: decision === "unclear" ? "" : contribution, reason };
}

export async function classifyAnswer(
  question: QuestionContext,
  answer: string,
  llm: LlmFn = chatJson,
): Promise<ClassifyResult> {
  const user = [
    `Skill: ${question.skillName}`,
    `Found in the source (who did it according to the source: ${question.actor}): ${question.evidence || "-"}`,
    `Question asked: ${question.question}`,
    `Student's answer: ${answer}`,
  ].join("\n");
  const result = await llm(CLASSIFY_PROMPT, user, (value) => (isObject(value) ? value : null));
  if (!result.ok) return { ok: false, error: "llm_unavailable", detail: result.error };
  return { ok: true, classification: validateClassification(result.value, answer) };
}

// ---- "Keep it current" updates ----

const UPDATE_PROMPT = [
  "A junior developer tells you about a change to their skills profile.",
  'action: "add" (a new skill they used), "set_status" (correct an existing skill, e.g. "I no longer use PHP"),',
  'or "none" (the message is not a skill update).',
  "skill: the technical skill name exactly as written in the message.",
  'status: "verified" (they built / wrote it themselves), "partial" (they used or debugged it),',
  '"no_experience" (they do not or no longer work with it).',
  "contribution: ONE sentence in their own words (at most 200 characters) about what they did.",
  'Answer as JSON: {"action":"add|set_status|none","skill":"...","status":"...","contribution":"..."}',
].join(" ");

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The skill name must appear in the student's own text (case-insensitive; short names as whole words). */
export function skillInText(skill: string, text: string): boolean {
  const name = collapseWhitespace(skill).toLowerCase();
  const haystack = collapseWhitespace(text).toLowerCase();
  if (!name) return false;
  if (name.length <= 3) {
    return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(name)}(?![a-z0-9])`, "i").test(haystack);
  }
  return haystack.includes(name);
}

/** Code rules over the LLM's update: action and status enums, skill 1–60 chars and present in the text. */
export type UpdateCheck = { update: SkillUpdate } | { update: null; reason: string };

export function validateUpdate(raw: unknown, text: string): UpdateCheck {
  const value = isObject(raw) ? raw : {};
  const action = value.action === "add" || value.action === "set_status" ? value.action : null;
  if (!action) return { update: null, reason: "I didn't find a skill change in that message." };

  const skill = collapseWhitespace(asText(value.skill));
  if (skill.length < 1 || skill.length > MAX_SKILL) return { update: null, reason: "I couldn't tell which skill you mean." };
  if (!skillInText(skill, text)) {
    return { update: null, reason: "I couldn't find that skill name in your message — please name it exactly." };
  }

  const status = DECISIONS.includes(value.status as InterviewDecision) ? (value.status as InterviewDecision) : null;
  if (!status) return { update: null, reason: `I couldn't tell how well you know ${skill}.` };

  const contribution = collapseWhitespace(asText(value.contribution)).slice(0, MAX_CONTRIBUTION);
  if (status !== "no_experience" && contribution.length < 3) {
    return { update: null, reason: `Tell me what you did with ${skill} yourself.` };
  }
  return { update: { action, skill, status, contribution } };
}

export async function parseUpdate(text: string, llm: LlmFn = chatJson): Promise<UpdateResult> {
  const result = await llm(UPDATE_PROMPT, `Message: ${text}`, (value) => (isObject(value) ? value : null));
  if (!result.ok) return { ok: false, error: "llm_unavailable", detail: result.error };
  const checked = validateUpdate(result.value, text);
  return checked.update ? { ok: true, update: checked.update } : { ok: true, update: null, reason: checked.reason };
}
