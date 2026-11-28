import { describe, expect, it } from "vitest";
import {
  buildProfileIndex,
  fullMatch,
  matchRequirement,
  scoreOffer,
  type ProfileSkill,
  type Requirement,
  type SkillStatus,
} from "./matching";

function skill(name: string, key: string, status: SkillStatus): ProfileSkill {
  return { name, key, status, source_kind: "manual", source_ref: null, evidence: null, contribution: null };
}

/** Mirrors the SIMULATED demo candidate (lib/demo-profile.ts) without touching the database. */
const demoProfile = {
  skills: [
    skill("Java", "java", "verified"),
    skill("Spring Boot", "spring boot", "verified"),
    skill("REST API", "rest api", "verified"),
    skill("Git", "git", "verified"),
    skill("SQL", "sql", "partial"),
    skill("PostgreSQL", "postgresql", "partial"),
    skill("CI/CD", "ci/cd", "needs_review"),
    skill("Docker", "docker", "no_experience"),
    skill("Linux", "linux", "verified"),
    skill("English", "english", "verified"),
  ],
};

const must = (name: string): Requirement => ({ name, requirement: "must", evidence: name });
const nice = (name: string): Requirement => ({ name, requirement: "nice", evidence: name });

describe("scoreOffer — Docker as must vs nice (FigJam T10/T11)", () => {
  const base = [must("Java")];
  const withMustDocker = scoreOffer([...base, must("Docker")], [], demoProfile);
  const withNiceDocker = scoreOffer([...base, nice("Docker")], [], demoProfile);

  it("scores the must version lower", () => {
    expect(withMustDocker.score).toBe(50);
    expect(withNiceDocker.score).toBe(75);
    expect(withMustDocker.score ?? -1).toBeLessThan(withNiceDocker.score ?? -1);
  });

  it("mentions Docker in the summary", () => {
    expect(withMustDocker.summary.join(" ")).toMatch(/Docker/);
  });

  it("says 'no experience' for a denied skill, never 'not confirmed' (that is the missing state)", () => {
    const text = withMustDocker.summary.join(" ");
    expect(text).toContain("You marked Docker as no experience");
    expect(text).not.toContain("not confirmed");
  });
});

describe("scoreOffer — per-requirement statuses (FigJam T14)", () => {
  const result = scoreOffer(
    [must("Java"), must("SQL"), must("Kubernetes"), must("Docker")],
    [],
    demoProfile,
  );

  it("reports verified, partial, missing and no_experience separately", () => {
    const statuses = Object.fromEntries(result.matched.map((m) => [m.requirement.name, m.status]));
    expect(statuses).toEqual({
      Java: "verified",
      SQL: "partial",
      Kubernetes: "missing",
      Docker: "no_experience",
    });
  });

  it("is not a full match", () => {
    expect(fullMatch(result)).toBe(false);
  });
});

describe("matchRequirement", () => {
  it("lets a verified PostgreSQL cover an SQL requirement and reports via", () => {
    const index = buildProfileIndex([skill("PostgreSQL", "postgresql", "verified")]);
    const match = matchRequirement(must("SQL"), index);
    expect(match.status).toBe("verified");
    expect(match.via).toBe("PostgreSQL");
  });

  it("does not set via when the key matches directly", () => {
    const index = buildProfileIndex([skill("Java", "java", "verified")]);
    expect(matchRequirement(must("Java"), index).via).toBeUndefined();
  });

  it("returns missing for an unknown skill", () => {
    const index = buildProfileIndex(demoProfile.skills);
    expect(matchRequirement(must("Kubernetes"), index).status).toBe("missing");
  });
});

describe("scoreOffer — edge cases", () => {
  it("returns a null score when the offer has no requirements", () => {
    expect(scoreOffer([], [], demoProfile)).toEqual({
      score: null,
      matched: [],
      summary: ["Not enough data to score"],
    });
  });

  it("counts duplicate requirement keys once, keeping the stronger level", () => {
    const result = scoreOffer([must("Java"), nice("JAVA")], [], demoProfile);
    expect(result.matched).toHaveLength(1);
    expect(result.matched[0].requirement.requirement).toBe("must");
    expect(result.score).toBe(100);
  });

  it("treats a must language like a must skill", () => {
    const result = scoreOffer([], [{ language: "English", level: "B2", requirement: "must" }], demoProfile);
    expect(result.score).toBe(100);
    expect(result.matched[0].requirement.name).toBe("English");
  });

  it("marks an unknown language as missing", () => {
    const result = scoreOffer([], [{ language: "German", level: null, requirement: "must" }], demoProfile);
    expect(result.score).toBe(0);
    expect(result.matched[0].status).toBe("missing");
  });

  it("is a full match when every must requirement is verified or partial", () => {
    expect(fullMatch(scoreOffer([must("Java"), must("SQL")], [], demoProfile))).toBe(true);
    expect(fullMatch(scoreOffer([must("Java"), must("Docker")], [], demoProfile))).toBe(false);
  });
});
