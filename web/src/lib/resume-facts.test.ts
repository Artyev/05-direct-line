// Unit tests for resume-facts.ts: only verified/partial skills become facts, private URLs are dropped,
// relevance order puts the job's must-have skills first.
import { describe, expect, it } from "vitest";
import type { ReqMatch } from "./matching";
import type { Profile, ProfileSkillRow, Project } from "./profile";
import { buildFacts, relevantSkillFacts } from "./resume-facts";

const skill = (overrides: Partial<ProfileSkillRow>): ProfileSkillRow => ({
  id: 1,
  name: "TypeScript",
  key: "typescript",
  status: "verified",
  source_kind: "git",
  source_ref: "github.com/alex-k/partner-api",
  evidence: "typed the API client",
  contribution: null,
  updatedAt: "2026-01-01T00:00:00Z",
  ...overrides,
});

const profile = (skills: ProfileSkillRow[]): Profile => ({
  name: "Alex Kovac",
  email: "alex@example.com",
  city: "Bratislava",
  headline: "Junior backend developer",
  summary: null,
  prefs: {
    families: [],
    cities: [],
    workModes: ["remote", "hybrid", "onsite"],
    minSalaryEur: null,
    juniorOnly: true,
    sendMode: "review",
    autoThreshold: 85,
  },
  skills,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
});

const req = (name: string, requirement: "must" | "nice"): ReqMatch => ({
  requirement: { name, requirement, evidence: "" },
  status: "verified",
});

const project = (overrides: Partial<Project>): Project => ({
  id: 7,
  name: "partner-api",
  url: "https://github.com/alex-k/partner-api",
  isPublic: true,
  description: "Spring Boot service for partner integrations",
  sourceKind: "git",
  verified: true,
  updatedAt: "2026-01-01T00:00:00Z",
  ...overrides,
});

describe("buildFacts", () => {
  it("never turns needs_review or no_experience skills into facts", () => {
    const result = buildFacts(
      profile([
        skill({ name: "Docker", key: "docker", status: "no_experience" }),
        skill({ name: "Kubernetes", key: "kubernetes", status: "needs_review" }),
        skill({ name: "Java", key: "java", status: "verified" }),
      ]),
      [],
      { requirements: [] },
    );
    const keys = result.facts.filter((fact) => fact.kind === "skill").map((fact) => fact.skillKey);
    expect(keys).toEqual(["java"]);
  });

  it("drops the URL of a private project", () => {
    const result = buildFacts(profile([]), [project({ isPublic: false })], { requirements: [] });
    const fact = result.facts.find((item) => item.kind === "project");
    expect(fact?.source).toBe("Your projects");
    expect(fact?.text).not.toContain("github.com");
  });

  it("keeps the URL of a public project", () => {
    const result = buildFacts(profile([]), [project({})], { requirements: [] });
    const fact = result.facts.find((item) => item.kind === "project");
    expect(fact?.source).toContain("https://github.com/alex-k/partner-api");
  });

  it("orders relevant skills: must before nice, then the rest of the verified skills", () => {
    const result = buildFacts(
      profile([
        skill({ name: "Python", key: "python", status: "verified" }),
        skill({ name: "Java", key: "java", status: "verified" }),
        skill({ name: "SQL", key: "sql", status: "partial" }),
        skill({ name: "React", key: "react", status: "verified" }),
      ]),
      [],
      { requirements: [req("React", "nice"), req("Java", "must"), req("Docker", "must")] },
    );
    expect(result.relevantSkillKeys).toEqual(["java", "react", "python", "sql"]);
  });

  it("uses the contribution as the skill fact text when present", () => {
    const result = buildFacts(
      profile([skill({ contribution: "Built the CI pipeline", evidence: "ci.yml" })]),
      [],
      { requirements: [] },
    );
    const fact = result.facts.find((item) => item.id === "s:typescript");
    expect(fact?.text).toBe("Built the CI pipeline");
    expect(result.facts.some((item) => item.id === "c:typescript")).toBe(true);
  });

  it("returns skill facts in relevance order for the skills list", () => {
    const result = buildFacts(
      profile([
        skill({ name: "Python", key: "python", status: "verified" }),
        skill({ name: "Java", key: "java", status: "verified" }),
      ]),
      [],
      { requirements: [req("Java", "must")] },
    );
    const list = relevantSkillFacts(result.facts, result.relevantSkillKeys);
    expect(list.map((fact) => fact.skillKey)).toEqual(["java", "python"]);
  });
});
