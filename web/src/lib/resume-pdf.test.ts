// Unit test for the word wrap used by the resume PDF (the rendering itself is checked in the browser e2e run).
import { describe, expect, it } from "vitest";
import { wrapText } from "./resume-pdf";

const width = (line: string) => line.length; // 1 unit per character

describe("wrapText", () => {
  it("wraps at word boundaries within the width", () => {
    expect(wrapText("aaa bbb ccc", width, 7)).toEqual(["aaa bbb", "ccc"]);
  });

  it("keeps paragraphs apart and never drops a long word", () => {
    expect(wrapText("one\ntwo verylongword", width, 5)).toEqual(["one", "two", "verylongword"]);
  });
});
