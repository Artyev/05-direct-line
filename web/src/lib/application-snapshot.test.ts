import { describe, expect, it } from "vitest";
import { describeSnapshot, nextCvVersion, parseSkillsJson, snapshotFromDraft } from "./application-snapshot";

const draft = {
  headline: " Junior backend developer ",
  projects: [
    { factId: "p1", name: "Partner API", url: null, bullets: [] },
    { factId: "p2", name: "Todo app", url: null, bullets: [] },
  ],
  skills: [
    { name: "Java", factId: "s1", partial: false },
    { name: "SQL", factId: "s2", partial: true },
  ],
  coverLetter: { language: "sk" as const, text: "…" },
};

describe("snapshotFromDraft", () => {
  it("records the first project as the highlighted one", () => {
    expect(snapshotFromDraft(draft)).toEqual({
      headline: "Junior backend developer",
      highlightedProject: "Partner API",
      skills: ["Java", "SQL"],
      letterLanguage: "sk",
    });
  });

  it("has no highlighted project when the draft has none", () => {
    expect(snapshotFromDraft({ ...draft, projects: [] }).highlightedProject).toBeNull();
  });
});

describe("nextCvVersion", () => {
  it("counts stored snapshots + 1", () => {
    expect(nextCvVersion(0)).toBe(1);
    expect(nextCvVersion(2)).toBe(3);
    expect(nextCvVersion(-1)).toBe(1);
  });
});

describe("parseSkillsJson / describeSnapshot", () => {
  it("parses only string arrays", () => {
    expect(parseSkillsJson('["Java",1,"SQL"]')).toEqual(["Java", "SQL"]);
    expect(parseSkillsJson("{bad")).toEqual([]);
  });

  it("summarises the snapshot", () => {
    expect(describeSnapshot({ cvVersion: 3, highlightedProject: "Partner API", skills: ["A", "B", "C", "D", "E"] })).toBe(
      "CV v3 · highlighted Partner API · skills A, B, C, D +1",
    );
    expect(describeSnapshot({ cvVersion: 1, highlightedProject: null, skills: [] })).toBe("CV v1 · no highlighted project");
  });
});
