import { describe, expect, it } from "vitest";
import { FAMILIES } from "./profile-input";
import { FAMILY_LABELS } from "./families";

describe("FAMILY_LABELS", () => {
  it("has a non-empty label for every family", () => {
    for (const family of FAMILIES) {
      expect(FAMILY_LABELS[family]).toBeTruthy();
      expect(FAMILY_LABELS[family].trim().length).toBeGreaterThan(0);
    }
  });

  it("has no extra keys beyond FAMILIES", () => {
    expect(Object.keys(FAMILY_LABELS).sort()).toEqual([...FAMILIES].sort());
  });
});
