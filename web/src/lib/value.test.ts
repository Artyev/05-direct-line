import { describe, expect, it } from "vitest";
import { asText, collapseWhitespace, formText, isObject } from "./value";

describe("value helpers", () => {
  it("isObject accepts plain objects only", () => {
    expect(isObject({ a: 1 })).toBe(true);
    expect(isObject(null)).toBe(false);
    expect(isObject([])).toBe(false);
    expect(isObject("x")).toBe(false);
  });

  it("asText and collapseWhitespace never throw on odd input", () => {
    expect(asText(42)).toBe("");
    expect(collapseWhitespace("  a \n\t b  ")).toBe("a b");
    expect(collapseWhitespace(null)).toBe("");
  });

  it("formText ignores files and missing fields", () => {
    const form = new FormData();
    form.set("name", "Alex");
    form.set("cv", new Blob(["x"]), "cv.pdf");
    expect(formText(form, "name")).toBe("Alex");
    expect(formText(form, "cv")).toBe("");
    expect(formText(form, "missing")).toBe("");
  });
});
