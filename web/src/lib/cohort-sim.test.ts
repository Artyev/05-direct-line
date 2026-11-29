import { describe, expect, it } from "vitest";
import { COHORT_LABEL, cohortInsights, MIN_COHORT_GROUP, SIMULATED_COHORT, type CohortStudent } from "./cohort-sim";

describe("cohortInsights", () => {
  it("covers all 40 SIMULATED students in every insight, with n per group", () => {
    expect(SIMULATED_COHORT).toHaveLength(40);
    for (const insight of cohortInsights()) {
      expect(insight.simulated).toBe(COHORT_LABEL);
      expect(insight.groups.reduce((sum, group) => sum + group.students, 0)).toBe(40);
      for (const group of insight.groups) {
        expect(group.simulated).toBe("SIMULATED");
        expect(group.students).toBeGreaterThan(0);
        expect(group.ratePercent).not.toBeNull();
      }
    }
  });

  it("is deterministic", () => {
    expect(cohortInsights()).toEqual(cohortInsights());
  });

  it("computes the rate per application and hides small groups", () => {
    const tiny: CohortStudent[] = [
      { family: "qa", cvLanguage: "sk", publicProjectLink: true, ledWithRoleProject: true, applications: 4, interviews: 1 },
      ...Array.from({ length: MIN_COHORT_GROUP }, () => ({
        family: "qa", cvLanguage: "en" as const, publicProjectLink: false, ledWithRoleProject: false, applications: 10, interviews: 3,
      })),
    ];
    const [, byLink] = cohortInsights(tiny);
    expect(byLink.groups[0]).toMatchObject({ students: 1, ratePercent: null });
    expect(byLink.groups[1]).toMatchObject({ students: MIN_COHORT_GROUP, applications: 50, interviews: 15, ratePercent: 30 });
  });

  it("answers 'which project to feature' (slide 8) with a group per featured-project kind", () => {
    const [byProject] = cohortInsights();
    expect(byProject.title).toMatch(/project the CV led with/);
    expect(byProject.groups.every((group) => group.students >= MIN_COHORT_GROUP)).toBe(true);
    const [matching, unrelated] = byProject.groups;
    expect(matching.ratePercent ?? 0).toBeGreaterThan(unrelated.ratePercent ?? 0);
  });
});
