// Turns a source digest into skill proposals: deterministic signals first, then LLM suggestions.
// Every LLM quote is checked against the source text; hallucinated items are dropped.
// The LLM function is injectable so tests never touch the network.
import { chatJson, type LlmResult } from "../llm";
import { quoteOccurs } from "../llm-parse";
import { skillKey } from "../skills";
import type { NewProposal } from "../proposals";
import type { Actor, SourceDigest } from "./types";

export type ProposeResult =
  | { ok: true; proposals: NewProposal[]; note?: string }
  | { ok: false; error: string };

type LlmFn = (system: string, user: string, validate: (value: unknown) => LlmSkill[] | null) => Promise<LlmResult<LlmSkill[]>>;

type LlmSkill = { name: string; evidence: string; actor: Actor; question: string };

const MAX_PROPOSALS = 15;

const SYSTEM_PROMPT = [
  "You extract technical skills from a developer's source material (repository files, AI coding session, or CV).",
  "List only concrete technical skills the PERSON demonstrably worked with.",
  "Name each skill the way job ads name it (e.g. \"PostgreSQL\", \"REST API\", \"Docker\", \"JUnit\"),",
  "never as a task description (not \"Index troubleshooting\" but \"PostgreSQL\"); one entry per skill.",
  "Actor rule: when the person ASKS the AI to do something (\"can you add…\", \"write…\", \"fix…\") and the AI",
  "does it, the actor is \"ai\"; \"user\" only when the text shows the person did it themselves",
  "(they ran, typed, debugged, pasted their own results, or a commit by them).",
  "For each skill give a verbatim evidence quote (at most 200 characters) copied exactly from the text,",
  'an actor ("user" when the person wrote/typed/debugged it themselves, "ai" when the AI generated it, "unclear"),',
  "and ONE concrete question asking what they did personally.",
  'Answer as JSON: {"skills":[{"name":"...","evidence":"...","actor":"user|ai|unclear","question":"..."}]}',
  "Return at most 15 skills. Never invent evidence that is not in the text.",
].join(" ");

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asActor = (value: unknown): Actor => (value === "user" || value === "ai" ? value : "unclear");

function validateLlmOutput(value: unknown): LlmSkill[] | null {
  if (!isObject(value) || !Array.isArray(value.skills)) return null;
  const skills: LlmSkill[] = [];
  for (const item of value.skills) {
    if (!isObject(item)) continue;
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const evidence = typeof item.evidence === "string" ? item.evidence.trim().slice(0, 200) : "";
    const question = typeof item.question === "string" ? item.question.trim() : "";
    if (!name || !evidence) continue;
    skills.push({ name, evidence, actor: asActor(item.actor), question });
  }
  return skills.length > 0 ? skills : null;
}

/** A quote like "Can you add a covering index?" is a request to the AI: the AI did the work. */
const REQUEST_TO_AI = /^\s*(?:now\s+|ok(?:ay)?,?\s+|then\s+)?(?:can|could|would|will)\s+you\b|^\s*(?:please\s+)?(?:help me|add|write|create|make|fix|generate|implement|refactor|update|change|set up)\b/i;

/**
 * Code check on the LLM's actor claim. In an AI coding session, a quote that asks the AI to do something can
 * never prove the person did it themselves; in a repository, only commits known to be theirs can.
 */
export function correctActor(actor: Actor, evidence: string, digest: Pick<SourceDigest, "kind" | "ownCommits">): Actor {
  if (actor !== "user") return actor;
  const isSession = digest.kind === "claude_code" || digest.kind === "codex";
  if (isSession && REQUEST_TO_AI.test(evidence)) return "ai";
  // Commits of a repository without an author filter may belong to anyone.
  if (digest.kind === "git" && !digest.ownCommits) return "unclear";
  return actor;
}

function defaultQuestion(actor: Actor, skill: string): string {
  if (actor === "ai") return "The AI generated this. What did you do with it yourself?";
  return `What did you personally do with ${skill}?`;
}

/** Merges signals and LLM items by canonical key: signal evidence wins, LLM question wins. */
function merge(signals: NewProposal[], llmItems: NewProposal[]): NewProposal[] {
  const byKey = new Map<string, NewProposal>();
  for (const signal of signals) {
    const key = skillKey(signal.skill);
    if (key && !byKey.has(key)) byKey.set(key, signal);
  }
  for (const item of llmItems) {
    const key = skillKey(item.skill);
    if (!key) continue;
    const existing = byKey.get(key);
    if (existing) {
      byKey.set(key, { ...existing, question: item.question || existing.question });
    } else {
      byKey.set(key, item);
    }
  }
  return [...byKey.values()].slice(0, MAX_PROPOSALS);
}

export async function proposeSkills(digest: SourceDigest, llm: LlmFn = chatJson): Promise<ProposeResult> {
  const signalProposals: NewProposal[] = digest.signals.map((signal) => ({
    skill: signal.skill,
    evidence: signal.evidence,
    actor: signal.actor,
    question: defaultQuestion(signal.actor, signal.skill),
  }));

  if (!digest.text.trim()) {
    return signalProposals.length > 0
      ? { ok: true, proposals: signalProposals }
      : { ok: false, error: "Nothing to read in this source." };
  }

  const userPrompt = `Source: ${digest.title} (${digest.kind})\n\n${digest.text}`;
  const result = await llm(SYSTEM_PROMPT, userPrompt, validateLlmOutput);

  if (!result.ok) {
    return {
      ok: true,
      proposals: signalProposals,
      note: "AI suggestions unavailable — showing only what was detected in files",
    };
  }

  const llmProposals: NewProposal[] = [];
  for (const item of result.value) {
    if (!quoteOccurs(item.evidence, digest.text)) continue;
    const actor = correctActor(item.actor, item.evidence, digest);
    llmProposals.push({
      skill: item.name,
      evidence: item.evidence,
      actor,
      question: actor === item.actor && item.question ? item.question : defaultQuestion(actor, item.name),
    });
  }

  const proposals = merge(signalProposals, llmProposals);
  if (proposals.length === 0) return { ok: false, error: "No skills found in this source." };
  return { ok: true, proposals };
}

