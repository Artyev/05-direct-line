import { describe, expect, it } from "vitest";
import {
  afterUnclear,
  buildQueue,
  chatState,
  chipOutcome,
  isChipId,
  nextQuestion,
  openingMessage,
  parseMeta,
  questionBody,
  savedMessage,
  type TranscriptEntry,
} from "./interview";
import { offerKeySets } from "./proposal-priority";
import type { Proposal, ProposalGroup } from "./proposals";

const proposal = (id: number, skillName: string, actor: Proposal["actor"] = "unclear"): Proposal => ({
  id,
  importId: 1,
  skillName,
  skillKey: skillName.toLowerCase(),
  sourceKind: "claude_code",
  sourceRef: "session.jsonl",
  evidence: `uses ${skillName}`,
  actor,
  question: `What did you do with ${skillName}?`,
  state: "open",
  createdAt: "2026-11-29T00:00:00Z",
});

const group = (proposals: Proposal[]): ProposalGroup => ({
  import: {
    id: 1,
    sourceKind: "claude_code",
    sourceRef: "session.jsonl",
    status: "ok",
    message: null,
    skillsFound: proposals.length,
    createdAt: "2026-11-29T00:00:00Z",
  },
  proposals,
});

const offers = offerKeySets([
  { requirements: [{ name: "Java" }, { name: "Docker" }] },
  { requirements: [{ name: "Java" }, { name: "Docker" }] },
  { requirements: [{ name: "Java" }, { name: "Git" }] },
]);

const reviewSkill = (name: string, status: "needs_review" | "verified" = "needs_review") => ({
  key: name.toLowerCase(),
  name,
  status,
  source_kind: "cv" as const,
  source_ref: null,
  evidence: null,
});

describe("buildQueue", () => {
  it("orders by job demand, AI-generated first on ties, then by name", () => {
    const queue = buildQueue(
      [group([proposal(1, "Flyway"), proposal(2, "Maven", "user"), proposal(3, "Docker", "user"), proposal(4, "Kotlin", "ai")])],
      [reviewSkill("Java"), reviewSkill("Git")],
      offers,
    );
    expect(queue.map((question) => question.skillName)).toEqual(["Java", "Docker", "Git", "Kotlin", "Flyway", "Maven"]);
    expect(queue.map((question) => question.demand)).toEqual([3, 2, 1, 0, 0, 0]);
  });

  it("maps proposals and needs_review skills to typed questions with stable ids", () => {
    const [first, second] = buildQueue([group([proposal(7, "Docker", "ai")])], [reviewSkill("Java")], offers);
    expect(first).toMatchObject({ id: "s:java", kind: "needs_review", proposalId: null, sourceLabel: "Resume" });
    expect(second).toMatchObject({
      id: "p:7",
      kind: "proposal",
      proposalId: 7,
      actor: "ai",
      sourceLabel: "Local Claude Code session",
      evidence: "uses Docker",
    });
  });

  it("asks a skill once and ignores skills that are already decided", () => {
    const queue = buildQueue([group([proposal(1, "Docker")])], [reviewSkill("Docker"), reviewSkill("Git", "verified")], offers);
    expect(queue.map((question) => question.id)).toEqual(["p:1"]);
  });

  it("returns an empty queue when nothing is open", () => {
    expect(buildQueue([], [], offers)).toEqual([]);
    expect(nextQuestion([], new Set())).toBeNull();
    expect(openingMessage(0)).toMatch(/Nothing to confirm/);
    expect(openingMessage(3)).toMatch(/I found 3 things .* only a clue — tell me what YOU did/);
  });
});

describe("nextQuestion", () => {
  it("skips questions the student skipped in this interview", () => {
    const queue = buildQueue([group([proposal(1, "Docker"), proposal(2, "Git")])], [], offers);
    expect(nextQuestion(queue, new Set(["p:1"]))?.id).toBe("p:2");
    expect(nextQuestion(queue, new Set(["p:1", "p:2"]))).toBeNull();
  });
});

describe("chips", () => {
  it("map deterministically to decisions without the LLM", () => {
    expect(chipOutcome("did_myself")).toMatchObject({ kind: "decision", decision: "verified" });
    expect(chipOutcome("ran_debugged")).toMatchObject({ kind: "decision", decision: "partial" });
    expect(chipOutcome("no_experience")).toMatchObject({ kind: "decision", decision: "no_experience" });
    expect(chipOutcome("skip")).toEqual({ kind: "skip" });
  });

  it("every decision chip carries a contribution resolveProposal accepts (3–300 chars)", () => {
    for (const id of ["did_myself", "ran_debugged", "no_experience"] as const) {
      const outcome = chipOutcome(id);
      if (outcome.kind !== "decision") throw new Error("expected a decision");
      expect(outcome.contribution.length).toBeGreaterThanOrEqual(3);
      expect(outcome.contribution.length).toBeLessThanOrEqual(300);
    }
  });

  it("rejects unknown chip ids", () => {
    expect(isChipId("skip")).toBe(true);
    expect(isChipId("delete_everything")).toBe(false);
  });
});

describe("messages", () => {
  it("formats the saved message and the question with its evidence", () => {
    expect(savedMessage("Docker", "partial", "ran the containers locally")).toBe(
      "Saved: Docker — partial · ‘ran the containers locally’",
    );
    const [question] = buildQueue([group([proposal(1, "Docker", "ai")])], [], offers);
    expect(questionBody(question)).toBe(
      "Docker — found in Local Claude Code session (written by the AI)\n“uses Docker”\n\nWhat did you do with Docker?",
    );
  });
});

const entry = (id: number, role: "bot" | "student", meta: object): TranscriptEntry => ({
  id,
  role,
  body: "",
  meta: parseMeta(JSON.stringify(meta)),
  createdAt: "",
});

describe("chatState", () => {
  it("is not started for an empty transcript", () => {
    expect(chatState([])).toEqual({ started: false, current: null, skipped: new Set() });
  });

  it("tracks the open question, follow-ups, saves and skips", () => {
    const undo = { proposalId: 1, skillKey: "docker", skillName: "Docker", before: null };
    const asked = [entry(1, "bot", { type: "intro" }), entry(2, "bot", { type: "question", questionId: "p:1", skillName: "Docker", followUp: false })];
    expect(chatState(asked).current).toEqual({ questionId: "p:1", skillName: "Docker", followUp: false });

    const followUp = [...asked, entry(3, "bot", { type: "question", questionId: "p:1", skillName: "Docker", followUp: true })];
    expect(chatState(followUp).current?.followUp).toBe(true);

    const saved = [...asked, entry(3, "bot", { type: "saved", questionId: "p:1", undo, undone: false })];
    expect(chatState(saved).current).toBeNull();

    const skipped = [...asked, entry(3, "bot", { type: "skipped", questionId: "p:1" })];
    expect(chatState(skipped)).toMatchObject({ current: null, skipped: new Set(["p:1"]) });
  });
});

describe("afterUnclear", () => {
  it("asks one follow-up, then gives up", () => {
    expect(afterUnclear(false)).toBe("follow_up");
    expect(afterUnclear(true)).toBe("give_up");
  });
});

describe("parseMeta", () => {
  it("turns malformed or unknown meta into a harmless info message", () => {
    expect(parseMeta(null)).toEqual({ type: "info" });
    expect(parseMeta("{not json")).toEqual({ type: "info" });
    expect(parseMeta(JSON.stringify({ type: "saved", undo: { skillKey: "x" } }))).toEqual({ type: "info" });
    expect(parseMeta(JSON.stringify({ type: "confirm", update: { action: "drop_table", skill: "x", status: "verified" } }))).toEqual({
      type: "info",
    });
  });

  it("keeps a valid undo snapshot", () => {
    const before = {
      name: "Docker",
      key: "docker",
      status: "needs_review",
      sourceKind: "cv",
      sourceRef: null,
      evidence: null,
      contribution: null,
      updatedAt: "2026-11-29T00:00:00Z",
    };
    const meta = parseMeta(JSON.stringify({ type: "saved", questionId: "s:docker", undo: { proposalId: null, skillKey: "docker", skillName: "Docker", before }, undone: false }));
    expect(meta).toEqual({ type: "saved", questionId: "s:docker", undo: { proposalId: null, skillKey: "docker", skillName: "Docker", before }, undone: false });
  });
});
