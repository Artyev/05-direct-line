import { describe, expect, it } from "vitest";
import {
  CODE_GUIDELINE_IDS,
  GUIDELINES,
  guidelinesByIds,
  guidelinesPrompt,
  parseAppliedGuidelines,
} from "./resume-guidelines";

describe("resume guidelines", () => {
  it("cites every guideline with a source page and a quote", () => {
    for (const guideline of GUIDELINES) {
      expect(guideline.url).toMatch(/^https:\/\/(careerservices\.fas\.harvard\.edu|capd\.mit\.edu|europass\.europa\.eu)\//);
      expect(guideline.quote.length).toBeGreaterThan(10);
    }
    expect(new Set(GUIDELINES.map((guideline) => guideline.source))).toEqual(new Set(["Harvard", "MIT", "Europass"]));
  });

  it("sends only the AI guidelines to the model, with their ids", () => {
    const prompt = guidelinesPrompt();
    expect(prompt).toContain("[mit-par] (MIT)");
    expect(prompt).toContain("[europass-strong-verbs] (Europass)");
    for (const id of CODE_GUIDELINE_IDS) expect(prompt).not.toContain(id);
  });

  it("keeps only known AI ids from the model's answer", () => {
    expect(parseAppliedGuidelines(["mit-par", "made-up", "harvard-every-line", "mit-par", 7])).toEqual(["mit-par"]);
    expect(parseAppliedGuidelines("mit-par")).toEqual([]);
  });

  it("ignores unknown ids from older drafts", () => {
    expect(guidelinesByIds(["gone", "europass-focus"]).map((guideline) => guideline.id)).toEqual(["europass-focus"]);
  });
});
