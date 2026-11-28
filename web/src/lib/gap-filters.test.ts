// Tests for the /skills URL state: parsing, defaults, href building and sorting.
import { describe, expect, it } from "vitest";
import { buildGapHref, parseGapQuery, sortGaps } from "./gap-filters";
import type { SkillGap } from "./gaps";

function gap(key: string, patch: Partial<SkillGap> = {}): SkillGap {
  return {
    key,
    name: key,
    demand: 0,
    mustDemand: 0,
    newFullMatches: 0,
    avgScoreGain: 0,
    offerIds: [],
    currentStatus: "missing",
    ...patch,
  };
}

describe("parseGapQuery", () => {
  it("falls back to the defaults for missing or unknown values", () => {
    expect(parseGapQuery({})).toEqual({ family: null, skill: null, sort: "impact" });
    expect(parseGapQuery({ family: "astrology", sort: "chaos", skill: "   " })).toEqual({
      family: null,
      skill: null,
      sort: "impact",
    });
  });

  it("keeps a known family and sort", () => {
    expect(parseGapQuery({ family: "backend", sort: "demand" })).toEqual({
      family: "backend",
      skill: null,
      sort: "demand",
    });
  });

  it("normalizes the skill key and takes the first value of a repeated param", () => {
    expect(parseGapQuery({ skill: ["React.js", "docker"] }).skill).toBe("react");
    expect(parseGapQuery({ skill: "Spring Boot" }).skill).toBe("spring boot");
  });
});

describe("buildGapHref", () => {
  it("omits default values", () => {
    expect(buildGapHref({ family: null, skill: null, sort: "impact" })).toBe("/skills");
  });

  it("keeps the family when a skill is selected", () => {
    expect(buildGapHref({ family: "backend", skill: null, sort: "impact" }, { skill: "docker" })).toBe(
      "/skills?family=backend&skill=docker",
    );
  });

  it("carries the sort order", () => {
    expect(buildGapHref({ family: null, skill: "docker", sort: "gain" })).toBe("/skills?skill=docker&sort=gain");
  });
});

describe("sortGaps", () => {
  const gaps = [
    gap("a", { demand: 5, avgScoreGain: 1, newFullMatches: 0 }),
    gap("b", { demand: 2, avgScoreGain: 9, newFullMatches: 3 }),
    gap("c", { demand: 5, avgScoreGain: 1, newFullMatches: 2 }),
  ];

  it("keeps the gaps.ts order for impact", () => {
    expect(sortGaps(gaps, "impact")).toBe(gaps);
  });

  it("sorts by demand, then new full matches", () => {
    expect(sortGaps(gaps, "demand").map((item) => item.key)).toEqual(["c", "a", "b"]);
  });

  it("sorts by average score gain, then demand", () => {
    expect(sortGaps(gaps, "gain").map((item) => item.key)).toEqual(["b", "a", "c"]);
  });

  it("does not mutate the input", () => {
    sortGaps(gaps, "gain");
    expect(gaps.map((item) => item.key)).toEqual(["a", "b", "c"]);
  });
});
