// Unit tests for weekly-goals.ts: determinism, one goal per kind, the extension rule table,
// the fallbacks (no projects, a single gap, no gaps), the week date, merging with stored goals and payload parsing.
import { describe, expect, it } from "vitest";
import type { SkillGap } from "./gaps";
import {
  goalId,
  mergeWeek,
  parseGoal,
  proposeGoals,
  weekStartOf,
  type GoalProject,
  type GoalSkill,
  type StoredGoal,
} from "./weekly-goals";

const gap = (key: string, name: string, overrides: Partial<SkillGap> = {}): SkillGap => ({
  key,
  name,
  demand: 4,
  mustDemand: 3,
  newFullMatches: 1,
  avgScoreGain: 12,
  offerIds: [],
  currentStatus: "missing",
  ...overrides,
});

const GAPS = [gap("docker", "Docker"), gap("ci/cd", "CI/CD"), gap("kubernetes", "Kubernetes")];
const PROJECTS: GoalProject[] = [
  { name: "Route planner", description: "shortest-path planner", verified: false },
  { name: "Partner API", description: "REST API for a partner catalog", verified: true },
];
const SKILLS: GoalSkill[] = [{ name: "Java", key: "java", status: "verified" }];
const WEEK = "2026-11-23";

describe("proposeGoals", () => {
  it("returns one goal of each kind", () => {
    const goals = proposeGoals(GAPS, PROJECTS, SKILLS, WEEK, 8);
    expect(goals.map((goal) => goal.kind)).toEqual(["practice", "extend", "build"]);
    for (const goal of goals) {
      expect(goal.steps).toHaveLength(3);
      expect(goal.estimate).not.toBe("");
      expect(goal.verify).toContain("import");
    }
  });

  it("is deterministic for the same week and inputs, and ids change with the week", () => {
    const a = proposeGoals(GAPS, PROJECTS, SKILLS, WEEK, 8);
    expect(proposeGoals(GAPS, PROJECTS, SKILLS, WEEK, 8)).toEqual(a);
    const next = proposeGoals(GAPS, PROJECTS, SKILLS, "2026-11-30", 8);
    expect(next.map((goal) => goal.id)).not.toEqual(a.map((goal) => goal.id));
  });

  it("practice uses the top gap with its curated starter and the demand in why", () => {
    const [practice] = proposeGoals(GAPS, PROJECTS, SKILLS, WEEK, 8);
    expect(practice.title).toBe("Practise Docker");
    expect(practice.steps[0]).toContain("Docker Compose");
    expect(practice.why).toBe("Mentioned by 4 of 8 jobs in your search, +12 est. match score.");
    expect(practice.estimate).toBe("2–4 h");
  });

  it("extend picks the verified project and a different gap with a specific rule", () => {
    const extend = proposeGoals(GAPS, PROJECTS, SKILLS, WEEK, 8)[1];
    expect(extend.title).toBe("Add a GitHub Actions workflow to Partner API");
    expect(extend.skillKeys).toEqual(["ci/cd"]);
  });

  it("extend containerises a database-backed project with PostgreSQL", () => {
    const extend = proposeGoals([gap("docker", "Docker")], PROJECTS, SKILLS, WEEK)[1];
    expect(extend.title).toBe("Containerise Partner API and run it with PostgreSQL in Docker Compose");
  });

  it("extend falls back to a generic sentence for a skill without a rule", () => {
    const extend = proposeGoals([gap("react", "React")], PROJECTS, SKILLS, WEEK)[1];
    expect(extend.title).toBe("Add one React feature to Partner API");
  });

  it("build combines two gap skills", () => {
    const build = proposeGoals(GAPS, PROJECTS, SKILLS, WEEK)[2];
    expect(build.skillKeys).toEqual(["ci/cd", "kubernetes"]);
    expect(build.title).toBe("Build a tiny website status checker with CI/CD + Kubernetes");
  });

  it("build prefers gap skills the other goals do not use", () => {
    const gaps = [...GAPS, gap("aws", "AWS"), gap("terraform", "Terraform")];
    const build = proposeGoals(gaps, PROJECTS, SKILLS, WEEK)[2];
    expect(build.skillKeys).toEqual(["kubernetes", "aws"]);
  });

  it("build with a single gap pairs it with a verified skill", () => {
    const build = proposeGoals([gap("react", "React")], [], SKILLS, WEEK)[1];
    expect(build.kind).toBe("build");
    expect(build.title).toBe("Build a tiny job-offer browser with React + Java");
    expect(build.skillKeys).toEqual(["react"]);
  });

  it("without projects there is no extend goal", () => {
    const goals = proposeGoals(GAPS, [], SKILLS, WEEK);
    expect(goals.map((goal) => goal.kind)).toEqual(["practice", "build"]);
  });

  it("without gaps there are no goals", () => {
    expect(proposeGoals([], PROJECTS, SKILLS, WEEK)).toEqual([]);
  });
});

describe("weekStartOf", () => {
  it("returns the Monday of the week", () => {
    expect(weekStartOf(new Date("2026-11-29T10:00:00Z"))).toBe("2026-11-23"); // Sunday
    expect(weekStartOf(new Date("2026-11-23T00:00:00Z"))).toBe("2026-11-23"); // Monday
    expect(weekStartOf(new Date("2026-12-02T23:00:00Z"))).toBe("2026-11-30");
  });
});

describe("goalId", () => {
  it("is built from the week, the kind and the skills", () => {
    expect(goalId(WEEK, "build", ["ci/cd", "node.js"])).toBe("2026-11-23:build:ci-cd+node-js");
  });
});

describe("mergeWeek", () => {
  it("keeps a stored goal for its kind and fills the other kinds with suggestions", () => {
    const suggestions = proposeGoals(GAPS, PROJECTS, SKILLS, WEEK);
    const stored: StoredGoal = {
      goal: { ...suggestions[1], title: "Older extend goal" },
      status: "accepted",
      weekStart: WEEK,
      updatedAt: "2026-11-24T08:00:00Z",
    };
    const week = mergeWeek(suggestions, [stored], WEEK);
    expect(week.map((item) => [item.goal.kind, item.status])).toEqual([
      ["practice", "suggested"],
      ["extend", "accepted"],
      ["build", "suggested"],
    ]);
    expect(week[1].goal.title).toBe("Older extend goal");
  });
});

describe("parseGoal", () => {
  it("round-trips a goal and rejects malformed payloads", () => {
    const [goal] = proposeGoals(GAPS, PROJECTS, SKILLS, WEEK);
    expect(parseGoal(JSON.stringify(goal))).toEqual(goal);
    expect(parseGoal("not json")).toBeNull();
    expect(parseGoal(JSON.stringify({ ...goal, kind: "other" }))).toBeNull();
  });
});
