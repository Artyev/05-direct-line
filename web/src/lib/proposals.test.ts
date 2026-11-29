import { describe, expect, it } from "vitest";
import { proposalsToStore, type NewProposal } from "./proposals";

const proposal = (skill: string): NewProposal => ({
  skill,
  evidence: "e",
  actor: "user",
  question: "q?",
});

describe("proposalsToStore", () => {
  it("skips skills that are verified or already waiting for a decision", () => {
    const kept = proposalsToStore([proposal("Docker"), proposal("JUnit"), proposal("Maven")], new Set(["docker", "junit"]));
    expect(kept.map((entry) => entry.proposal.skill)).toEqual(["Maven"]);
  });

  it("keeps one proposal per skill within the same import", () => {
    const kept = proposalsToStore([proposal("CI/CD"), proposal("ci/cd"), proposal("SQL")], new Set());
    expect(kept.map((entry) => entry.proposal.skill)).toEqual(["CI/CD", "SQL"]);
  });

  it("ignores names without a usable key", () => {
    expect(proposalsToStore([proposal("   ")], new Set())).toEqual([]);
  });
});
