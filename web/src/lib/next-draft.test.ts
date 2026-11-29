import { describe, expect, it } from "vitest";
import { nextDraftSuggestions, toHistoryItems, type HistoryItem } from "./next-draft";

let nextId = 1;
const item = (project: string | null, reachedInterview: boolean, language: "sk" | "en" = "en", matchScore = 80): HistoryItem => ({
  applicationId: nextId++,
  matchScore,
  reachedInterview,
  snapshot: { highlightedProject: project, letterLanguage: language },
});

describe("nextDraftSuggestions", () => {
  it("returns nothing without history", () => {
    expect(nextDraftSuggestions([])).toEqual([]);
  });

  it("advises leading with the project that went better, with counts", () => {
    const items = [
      item("Partner API", true), item("Partner API", true), item("Partner API", false),
      item(null, false), item(null, false), item(null, false),
    ];
    const project = nextDraftSuggestions(items).find((suggestion) => suggestion.id === "project");
    expect(project?.status).toBe("advice");
    expect(project?.text).toContain("Keep leading with Partner API");
    expect(project?.evidence).toBe(
      "Led with Partner API: 2 of 3 got an interview · Led with something else or nothing: 0 of 3 got an interview",
    );
    expect(project?.text).toContain("your own history");
  });

  it("says there is not enough history when a group has n < 2", () => {
    const items = [item("Partner API", true), item("Partner API", false), item(null, false)];
    const project = nextDraftSuggestions(items).find((suggestion) => suggestion.id === "project");
    expect(project?.status).toBe("not-enough");
    expect(project?.text).toContain("Not enough history yet (n = 1");
  });

  it("reports no difference for equal rates", () => {
    const items = [item("A", true, "sk"), item("A", false, "sk"), item("B", true, "en"), item("B", false, "en")];
    const language = nextDraftSuggestions(items).find((suggestion) => suggestion.id === "language");
    expect(language?.status).toBe("no-difference");
  });

  it("puts advice first and never returns more than three", () => {
    const items = [
      item("A", true, "sk", 90), item("A", true, "sk", 90),
      item("B", false, "sk", 40), item("B", false, "sk", 40),
    ];
    const suggestions = nextDraftSuggestions(items);
    expect(suggestions.length).toBeLessThanOrEqual(3);
    expect(suggestions[0].status).toBe("advice");
    expect(suggestions.at(-1)?.status).toBe("not-enough");
  });

  it("ignores applications without a snapshot in the project rule", () => {
    const items: HistoryItem[] = [{ applicationId: 99, matchScore: 80, reachedInterview: true, snapshot: null }];
    const project = nextDraftSuggestions(items).find((suggestion) => suggestion.id === "project");
    expect(project?.status).toBe("not-enough");
  });
});

describe("toHistoryItems", () => {
  it("counts an interview that later ended in a rejection", () => {
    const [entry] = toHistoryItems(
      [{ id: 5, status: "rejected", matchScore: 72, events: [{ status: "sent" }, { status: "interview" }, { status: "rejected" }] }],
      [{ applicationId: 5, highlightedProject: "Partner API", letterLanguage: "sk" }],
    );
    expect(entry).toEqual({
      applicationId: 5,
      matchScore: 72,
      reachedInterview: true,
      snapshot: { highlightedProject: "Partner API", letterLanguage: "sk" },
    });
  });
});
