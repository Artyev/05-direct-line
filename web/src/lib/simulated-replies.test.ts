import { describe, expect, it } from "vitest";
import { simulateReply } from "./simulated-replies";

const OFFERS = ["5378949", "5380123", "5400111", "5412345", "5423456", "5434567", "5445678", "5456789"];

describe("simulateReply", () => {
  it("is deterministic for the same offer and week", () => {
    for (const id of OFFERS) {
      expect(simulateReply(id, 82)).toEqual(simulateReply(id, 82));
    }
  });

  it("gives different outcomes across offers", () => {
    const outcomes = new Set(OFFERS.map((id) => simulateReply(id, 75).outcome));
    expect(outcomes.size).toBeGreaterThan(1);
  });

  it("weights interviews higher for a strong score", () => {
    const strong = Array.from({ length: 400 }, (_, i) => simulateReply(`strong-${i}`, 88).outcome);
    const weak = Array.from({ length: 400 }, (_, i) => simulateReply(`weak-${i}`, 40).outcome);
    const interviewsStrong = strong.filter((outcome) => outcome === "interview").length;
    const interviewsWeak = weak.filter((outcome) => outcome === "interview").length;
    expect(interviewsStrong).toBeGreaterThan(interviewsWeak);
    expect(interviewsStrong / strong.length).toBeGreaterThan(0.35);
    expect(interviewsWeak / weak.length).toBeLessThan(0.25);
  });

  it("never produces an offer on the first reply", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(simulateReply(`first-${i}`, 95).status).not.toBe("offer");
    }
  });

  it("can produce an offer only as a reply to an interview", () => {
    const afterInterview = Array.from({ length: 200 }, (_, i) => simulateReply(`second-${i}`, 90, 2, "interview").status);
    expect(afterInterview).toContain("offer");
    const firstReplies = Array.from({ length: 200 }, (_, i) => simulateReply(`second-${i}`, 90, 2, "sent").status);
    expect(firstReplies).not.toContain("offer");
  });

  it("lets a later week bring a reply after a no-reply week", () => {
    const silent = Array.from({ length: 200 }, (_, i) => `silent-${i}`).filter(
      (id) => simulateReply(id, 50, 1).outcome === "none",
    );
    expect(silent.length).toBeGreaterThan(0);
    const later = silent.map((id) => [2, 3, 4].map((week) => simulateReply(id, 50, week).outcome));
    expect(later.some((weeks) => weeks.some((outcome) => outcome !== "none"))).toBe(true);
  });

  it("treats a missing score as weak", () => {
    const outcomes = Array.from({ length: 100 }, (_, i) => simulateReply(`null-${i}`, null).outcome);
    expect(outcomes.filter((outcome) => outcome === "interview").length).toBeLessThan(30);
  });
});

