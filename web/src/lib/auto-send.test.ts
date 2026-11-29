import { describe, expect, it } from "vitest";
import { autoCandidates, autoSendBlocker } from "./auto-send";

const jobs = [
  { id: "a", title: "A", score: 95 },
  { id: "b", title: "B", score: 89 },
  { id: "c", title: "C", score: null },
  { id: "d", title: "D", score: 97 },
  { id: "e", title: "E", score: 90 },
];

describe("autoCandidates", () => {
  it("keeps jobs at or above the threshold without an application, best first", () => {
    expect(autoCandidates(jobs, 90, new Set(["a"])).map((job) => job.id)).toEqual(["d", "e"]);
  });

  it("never picks an unscored job and respects the limit", () => {
    expect(autoCandidates(jobs, 0, new Set(), 2).map((job) => job.id)).toEqual(["d", "a"]);
  });
});

describe("autoSendBlocker", () => {
  const verified = [{ status: "verified" }];
  it("needs a valid e-mail", () => {
    expect(autoSendBlocker({ email: "", skills: verified })).toMatch(/e-mail/);
  });
  it("needs at least one verified or partly verified skill", () => {
    expect(autoSendBlocker({ email: "a@b.sk", skills: [{ status: "needs_review" }] })).toMatch(/Verify/);
  });
  it("allows sending otherwise", () => {
    expect(autoSendBlocker({ email: "a@b.sk", skills: [{ status: "partial" }] })).toBeNull();
  });
});
