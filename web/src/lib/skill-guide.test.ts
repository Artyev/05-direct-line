// Tests for the curated skill guide: canonical keys, complete entries, unknown-key behaviour.
import { describe, expect, it } from "vitest";
import { guideFor, SKILL_GUIDE } from "./skill-guide";
import { skillKey } from "./skills";

describe("SKILL_GUIDE", () => {
  it("uses canonical skill keys", () => {
    for (const key of Object.keys(SKILL_GUIDE)) {
      expect(skillKey(key), key).toBe(key);
    }
  });

  it("has a blurb, a starter and a known difficulty for every skill", () => {
    for (const [key, guide] of Object.entries(SKILL_GUIDE)) {
      expect(guide.blurb.trim(), key).not.toBe("");
      expect(guide.starter.trim(), key).not.toBe("");
      expect(["Beginner", "Intermediate", "Advanced"], key).toContain(guide.difficulty);
    }
  });
});

describe("guideFor", () => {
  it("returns the curated entry", () => {
    expect(guideFor("docker")?.difficulty).toBe("Beginner");
  });

  it("returns null for a skill without a curated entry", () => {
    expect(guideFor("cobol")).toBeNull();
    expect(guideFor("")).toBeNull();
  });
});
