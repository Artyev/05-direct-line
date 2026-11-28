import { describe, expect, it } from "vitest";
import { correctActor, proposeSkills } from "./extract";
import type { SourceDigest } from "./types";

const digest: SourceDigest = {
  kind: "git",
  ref: "github.com/o/r",
  title: "o/r",
  signals: [{ skill: "Docker", evidence: "FROM eclipse-temurin:17-jre", file: "Dockerfile", actor: "unclear" }],
  text: "Dockerfile\nFROM eclipse-temurin:17-jre\nWe also use PostgreSQL for storage.",
};

describe("proposeSkills", () => {
  it("drops hallucinated evidence quotes", async () => {
    const fake = async () => ({
      ok: true as const,
      value: [
        { name: "Kubernetes", evidence: "kind: Deployment in helm chart", actor: "unclear" as const, question: "Q?" },
        { name: "PostgreSQL", evidence: "We also use PostgreSQL", actor: "user" as const, question: "Did you write the SQL?" },
      ],
    });
    const result = await proposeSkills(digest, fake);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const skills = result.proposals.map((p) => p.skill);
    expect(skills).toContain("PostgreSQL");
    expect(skills).not.toContain("Kubernetes");
  });

  it("merges a signal and an LLM item for the same skill", async () => {
    const fake = async () => ({
      ok: true as const,
      value: [
        { name: "Docker", evidence: "FROM eclipse-temurin:17-jre", actor: "unclear" as const, question: "Did you write the Dockerfile?" },
      ],
    });
    const result = await proposeSkills(digest, fake);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const docker = result.proposals.filter((p) => p.skill === "Docker");
    expect(docker).toHaveLength(1);
    expect(docker[0].question).toBe("Did you write the Dockerfile?");
  });

  it("falls back to signals when the LLM fails", async () => {
    const fake = async () => ({ ok: false as const, error: "boom" });
    const result = await proposeSkills(digest, fake);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.note).toContain("AI suggestions unavailable");
    expect(result.proposals.map((p) => p.skill)).toEqual(["Docker"]);
  });
});


describe("correctActor", () => {
  it("turns a request to the AI into an AI action in a session", () => {
    expect(correctActor("user", "Now can you add a covering index?", { kind: "claude_code" })).toBe("ai");
    expect(correctActor("user", "Add a Dockerfile that builds the jar", { kind: "codex" })).toBe("ai");
  });

  it("keeps the person's own work and non-session sources unchanged", () => {
    expect(correctActor("user", "Here are the EXPLAIN results: Seq Scan on catalog", { kind: "claude_code" })).toBe("user");
    expect(correctActor("user", "Add catalog endpoint validation", { kind: "git", ownCommits: true })).toBe("user");
    expect(correctActor("user", "Wrote the summary myself", { kind: "cv" })).toBe("user");
  });

  it("does not credit the person with commits of unknown authors", () => {
    expect(correctActor("user", "Add Dependabot and auto-merge", { kind: "git", ownCommits: false })).toBe("unclear");
    expect(correctActor("user", "Add Dependabot and auto-merge", { kind: "git" })).toBe("unclear");
  });
});
