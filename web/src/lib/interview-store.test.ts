import { describe, expect, it } from "vitest";
import { changedAfter } from "./interview-store";

describe("changedAfter (interview Undo guard)", () => {
  it("treats the save itself (same request) as unchanged", () => {
    expect(changedAfter("2026-11-29T10:00:01.200Z", "2026-11-29T10:00:01Z")).toBe(false);
  });
  it("detects a later change to the skill", () => {
    expect(changedAfter("2026-11-29T10:05:00Z", "2026-11-29T10:00:00Z")).toBe(true);
  });
  it("never blocks on unparseable dates", () => {
    expect(changedAfter("garbage", "2026-11-29T10:00:00Z")).toBe(false);
  });
});
