import { describe, expect, it } from "vitest";
import { coveredKeys, IMPLIES, skillKey } from "./skills";

describe("skillKey", () => {
  it("normalizes case and whitespace", () => {
    expect(skillKey("  JIRA ")).toBe("jira");
    expect(skillKey("Jira")).toBe("jira");
    expect(skillKey("Spring   Boot")).toBe("spring boot");
  });

  it("maps aliases to canonical keys", () => {
    expect(skillKey("Postgres")).toBe("postgresql");
    expect(skillKey("JS")).toBe("javascript");
    expect(skillKey("TS")).toBe("typescript");
    expect(skillKey("k8s")).toBe("kubernetes");
    expect(skillKey("springboot")).toBe("spring boot");
    expect(skillKey("Java 17")).toBe("java");
    expect(skillKey("Java 21")).toBe("java");
  });

  it("keeps GitHub Actions as its own skill", () => {
    expect(skillKey("GitHub Actions")).toBe("github actions");
    expect(skillKey("GitHub Actions")).not.toBe(skillKey("CI/CD"));
  });

  it("returns an empty key for blank input", () => {
    expect(skillKey("   ")).toBe("");
  });
});

describe("coveredKeys", () => {
  it("includes the key itself", () => {
    expect(coveredKeys("docker")).toEqual(new Set(["docker", "containers"]));
  });

  it("covers the general skill through IMPLIES", () => {
    expect(coveredKeys("postgresql").has("sql")).toBe(true);
    expect(coveredKeys("spring boot").has("java")).toBe(true);
    expect(coveredKeys("github actions").has("ci/cd")).toBe(true);
    expect(coveredKeys("typescript").has("javascript")).toBe(true);
    expect(coveredKeys("aws").has("cloud computing")).toBe(true);
  });

  it("does not imply in the other direction", () => {
    expect(coveredKeys("sql").has("postgresql")).toBe(false);
    expect(coveredKeys("java").has("spring boot")).toBe(false);
  });

  it("uses canonical keys on both sides of every implication", () => {
    for (const [key, targets] of Object.entries(IMPLIES)) {
      expect(skillKey(key)).toBe(key);
      for (const target of targets) expect(skillKey(target)).toBe(target);
    }
  });
});
