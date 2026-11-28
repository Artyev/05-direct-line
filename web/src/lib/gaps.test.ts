import { describe, expect, it } from "vitest";
import { analyzeGaps, simulateVerified, topGap, type GapOffer, type SkillGap } from "./gaps";
import type { ProfileSkill, Requirement, SkillStatus } from "./matching";

function skill(name: string, key: string, status: SkillStatus): ProfileSkill {
  return { name, key, status, source_kind: "manual", source_ref: null, evidence: null, contribution: null };
}

const profile = {
  skills: [skill("Java", "java", "verified"), skill("Docker", "docker", "no_experience")],
};

const must = (name: string): Requirement => ({ name, requirement: "must", evidence: name });
const nice = (name: string): Requirement => ({ name, requirement: "nice", evidence: name });

const offers: GapOffer[] = [
  { id: "v1", requirements: [must("Java")] },
  { id: "v2", requirements: [must("Java"), must("Docker")] },
  { id: "v3", requirements: [must("Java"), nice("Docker")] },
  { id: "v4", requirements: [must("Python")] },
];

function gapByKey(gaps: SkillGap[], key: string): SkillGap {
  const found = gaps.find((gap) => gap.key === key);
  if (!found) throw new Error(`No gap for ${key}`);
  return found;
}

describe("analyzeGaps", () => {
  const gaps = analyzeGaps(offers, profile);

  it("measures Docker demand across must and nice requirements", () => {
    const docker = gapByKey(gaps, "docker");
    expect(docker.demand).toBe(2);
    expect(docker.mustDemand).toBe(1);
    expect(docker.offerIds).toEqual(["v2", "v3"]);
    expect(docker.currentStatus).toBe("no_experience");
  });

  it("counts the offers that would become full matches", () => {
    expect(gapByKey(gaps, "docker").newFullMatches).toBe(1);
  });

  it("reports a positive average score gain", () => {
    expect(gapByKey(gaps, "docker").avgScoreGain).toBeGreaterThan(0);
  });

  it("never lists a verified skill as a gap", () => {
    expect(gaps.some((gap) => gap.key === "java")).toBe(false);
  });

  it("puts skills that several offers mention before one-offer skills (FigJam T12: Docker)", () => {
    expect(topGap(gaps)?.key).toBe("docker");
    expect(gaps.map((gap) => gap.key)).toEqual(["docker", "python"]);
  });

  it("returns no gaps when every requirement is verified", () => {
    expect(analyzeGaps([{ id: "v1", requirements: [must("Java")] }], profile)).toEqual([]);
    expect(topGap([])).toBeNull();
  });
});

describe("simulateVerified", () => {
  it("returns a new profile and leaves the input untouched", () => {
    const simulated = simulateVerified(profile, "docker");
    expect(simulated.skills.find((s) => s.key === "docker")?.status).toBe("verified");
    expect(profile.skills.find((s) => s.key === "docker")?.status).toBe("no_experience");
    expect(simulated.skills).not.toBe(profile.skills);
  });

  it("adds a skill that the profile does not have yet", () => {
    const simulated = simulateVerified(profile, "kubernetes");
    expect(simulated.skills.find((s) => s.key === "kubernetes")?.status).toBe("verified");
    expect(profile.skills.some((s) => s.key === "kubernetes")).toBe(false);
  });

  it("does not let a skill from a single offer outrank one that many offers want", () => {
    const offers = [
      { id: "rare", requirements: [must("Java"), must("Pega")] },
      ...["a", "b", "c", "d"].map((id) => ({ id, requirements: [must("Java"), must("Python"), must("SQL")] })),
    ];
    expect(topGap(analyzeGaps(offers, profile))?.key).not.toBe("pega");
  });
});
