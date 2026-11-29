// Unit tests for resume-relevance.ts: projects that relate to the job lead the resume, unrelated ones are left out
// (with a reason), at least one project is always kept and IMPLIES counts (PostgreSQL → SQL).
import { describe, expect, it } from "vitest";
import type { ReqMatch } from "./matching";
import type { Profile, ProfileSkillRow, Project } from "./profile";
import { buildFacts, type Fact } from "./resume-facts";
import { LEFT_OUT_REASON, MAX_PROJECTS, mentionsWord, rankProjectsForJob } from "./resume-relevance";

const req = (name: string, requirement: "must" | "nice" = "must"): ReqMatch => ({
  requirement: { name, requirement, evidence: "" },
  status: "missing",
});

const projectFact = (id: string, name: string, description: string, overrides: Partial<Fact> = {}): Fact => ({
  id: `p:${id}`,
  kind: "project",
  text: `${name} — ${description}`,
  name,
  url: null,
  strength: "verified",
  source: "Your projects",
  ...overrides,
});

const skillFact = (key: string, name: string, source: string): Fact => ({
  id: `s:${key}`,
  kind: "skill",
  text: name,
  skillKey: key,
  name,
  strength: "verified",
  source,
});

const frontendJob = [req("React"), req("TypeScript"), req("CSS", "nice")];

describe("rankProjectsForJob", () => {
  it("keeps the React project for a frontend job and leaves out the ML project", () => {
    const react = projectFact("1", "Offer search UI", "React and TypeScript single-page app with a filter panel");
    const ml = projectFact("2", "Churn model", "PyTorch classifier trained on telecom data");
    const result = rankProjectsForJob([ml, react], [], frontendJob);
    expect(result.kept.map((fact) => fact.name)).toEqual(["Offer search UI"]);
    expect(result.leftOut).toEqual([{ name: "Churn model", reason: LEFT_OUT_REASON }]);
  });

  it("always keeps at least one project, preferring a verified one", () => {
    const unverified = projectFact("1", "Route planner", "shortest-path planner", { strength: "partial" });
    const verified = projectFact("2", "Weather bot", "a Telegram bot");
    const result = rankProjectsForJob([unverified, verified], [], frontendJob);
    expect(result.kept.map((fact) => fact.name)).toEqual(["Weather bot"]);
    expect(result.leftOut.map((item) => item.name)).toEqual(["Route planner"]);
  });

  it("counts IMPLIES: a PostgreSQL project is relevant to a SQL requirement", () => {
    const db = projectFact("1", "Booking DB", "PostgreSQL schema with indexes");
    const other = projectFact("2", "Route planner", "shortest-path planner");
    const result = rankProjectsForJob([other, db], [], [req("SQL")]);
    expect(result.kept.map((fact) => fact.name)).toEqual(["Booking DB"]);
  });

  it("links a skill to a project through the repository named in the skill's source", () => {
    const api = projectFact("1", "Partner API", "catalog service", { url: "github.com/alex-k/partner-api" });
    const other = projectFact("2", "Notes", "personal notes app");
    const skills = [skillFact("spring boot", "Spring Boot", "GitHub · alex-k/partner-api · pom.xml")];
    const result = rankProjectsForJob([other, api], skills, [req("Java")]);
    expect(result.kept.map((fact) => fact.name)).toEqual(["Partner API"]);
  });

  it("orders kept projects by score and caps them", () => {
    const projects = [
      projectFact("1", "A", "React app"),
      projectFact("2", "B", "React and TypeScript app"),
      projectFact("3", "C", "React app with CSS"),
      projectFact("4", "D", "React, TypeScript and CSS app"),
      projectFact("5", "E", "React widget"),
    ];
    const result = rankProjectsForJob(projects, [], frontendJob);
    expect(result.kept).toHaveLength(MAX_PROJECTS);
    expect(result.kept.map((fact) => fact.name)).toEqual(["D", "B", "C"]);
    expect(result.leftOut.map((item) => item.name)).toEqual(["A", "E"]);
    expect(result.leftOut[0].reason).not.toBe(LEFT_OUT_REASON);
  });

  it("is deterministic", () => {
    const projects = [projectFact("1", "A", "React app"), projectFact("2", "B", "Go service")];
    expect(rankProjectsForJob(projects, [], frontendJob)).toEqual(rankProjectsForJob(projects, [], frontendJob));
  });

  it("returns nothing for no projects", () => {
    expect(rankProjectsForJob([], [], frontendJob)).toEqual({ kept: [], leftOut: [] });
  });
});

describe("mentionsWord", () => {
  it("matches whole words only", () => {
    expect(mentionsWord("Built with Java 17", "java")).toBe(true);
    expect(mentionsWord("JavaScript client", "java")).toBe(false);
    expect(mentionsWord("pipelines with CI/CD.", "ci/cd")).toBe(true);
  });
});

describe("buildFacts with relevance", () => {
  const profile: Profile = {
    name: "Alex Kovac",
    email: "alex@example.com",
    city: "Bratislava",
    headline: "Junior developer",
    summary: null,
    prefs: {
      families: [],
      cities: [],
      workModes: ["remote"],
      minSalaryEur: null,
      juniorOnly: true,
      sendMode: "review",
      autoThreshold: 85,
    },
    skills: [] as ProfileSkillRow[],
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
  const project = (id: number, name: string, description: string): Project => ({
    id,
    name,
    url: null,
    isPublic: false,
    description,
    sourceKind: "git",
    verified: true,
    updatedAt: "2026-01-01T00:00:00Z",
  });

  it("gives the LLM only the kept projects and reports the rest", () => {
    const result = buildFacts(
      profile,
      [project(1, "Route planner", "shortest-path route planner"), project(2, "Shop UI", "React storefront")],
      { requirements: frontendJob },
    );
    expect(result.facts.filter((fact) => fact.kind === "project").map((fact) => fact.name)).toEqual(["Shop UI"]);
    expect(result.leftOutProjects).toEqual([{ name: "Route planner", reason: LEFT_OUT_REASON }]);
  });
});
