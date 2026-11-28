import { describe, expect, it } from "vitest";
import { extractJson, quoteOccurs } from "./llm-parse";

describe("extractJson", () => {
  it("parses plain JSON", () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  it("strips ```json fences", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it("tolerates leading prose", () => {
    expect(extractJson('Here is the result:\n{"a":1}')).toEqual({ a: 1 });
  });

  it("returns null for invalid JSON", () => {
    expect(extractJson("not json at all")).toBeNull();
  });
});

describe("quoteOccurs", () => {
  it("matches across whitespace and case", () => {
    expect(quoteOccurs("Spring  BOOT starter", "we use spring boot starter web")).toBe(true);
  });

  it("rejects short quotes", () => {
    expect(quoteOccurs("SQL", "we use SQL")).toBe(false);
  });

  it("rejects quotes that are not present", () => {
    expect(quoteOccurs("Kubernetes deployment", "we use Docker")).toBe(false);
  });
});

