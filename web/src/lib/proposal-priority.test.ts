import { describe, expect, it } from "vitest";
import { demandFor, focusReview, offerKeySets } from "./proposal-priority";
import type { Proposal, ProposalGroup } from "./proposals";

const proposal = (id: number, skillName: string, actor: Proposal["actor"] = "unclear"): Proposal => ({
  id,
  importId: 1,
  skillName,
  skillKey: skillName.toLowerCase(),
  sourceKind: "git",
  sourceRef: "github.com/o/r",
  evidence: skillName,
  actor,
  question: "?",
  state: "open",
  createdAt: "2026-11-28T00:00:00Z",
});

const group: ProposalGroup = {
  import: {
    id: 1,
    sourceKind: "git",
    sourceRef: "github.com/o/r",
    status: "ok",
    message: null,
    skillsFound: 5,
    createdAt: "2026-11-28T00:00:00Z",
  },
  proposals: [
    proposal(1, "Flyway"),
    proposal(2, "Docker", "ai"),
    proposal(3, "PostgreSQL"),
    proposal(4, "Maven", "user"),
    proposal(5, "Java"),
  ],
};

const offers = offerKeySets([
  { requirements: [{ name: "Java" }, { name: "SQL" }, { name: "Docker" }] },
  { requirements: [{ name: "Java" }, { name: "Docker" }] },
  { requirements: [{ name: "Java" }, { name: "SQL" }] },
]);

describe("demandFor", () => {
  it("counts each offer once and follows IMPLIES (PostgreSQL answers SQL)", () => {
    expect(demandFor("java", offers)).toBe(3);
    expect(demandFor("postgresql", offers)).toBe(2);
    expect(demandFor("flyway", offers)).toBe(0);
  });
});

describe("focusReview", () => {
  it("shows the 3 proposals the search asks for most and folds the rest", () => {
    const queue = focusReview([group], offers);
    expect(queue.groups[0].shown.map((p) => p.skillName)).toEqual(["Java", "Docker", "PostgreSQL"]);
    expect(queue.groups[0].hidden.map((p) => p.skillName)).toEqual(["Flyway", "Maven"]);
    expect(queue.hiddenTotal).toBe(2);
    expect(queue.offers).toBe(3);
  });

  it("puts AI-generated findings first when demand is equal", () => {
    const queue = focusReview([group], offerKeySets([]));
    expect(queue.groups[0].shown[0].skillName).toBe("Docker");
  });

  it("shows everything on request", () => {
    const queue = focusReview([group], offers, { showAll: true });
    expect(queue.groups[0].shown).toHaveLength(5);
    expect(queue.hiddenTotal).toBe(0);
  });
});
