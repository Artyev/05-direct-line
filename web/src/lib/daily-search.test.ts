import { describe, expect, it } from "vitest";
import { autoSendLines, buildReport, diffRuns, isRunDue, nextRunAt, parseSearchTime, searchTimeOrDefault, type ScoredJob } from "./daily-search";

const at = (h: number, m = 0) => new Date(2026, 10, 29, h, m); // 29 Nov 2026, local time

describe("parseSearchTime", () => {
  it("accepts HH:MM and rejects anything else", () => {
    expect(parseSearchTime("20:00")).toBe(1200);
    expect(parseSearchTime("07:05")).toBe(425);
    expect(parseSearchTime("24:00")).toBeNull();
    expect(parseSearchTime("8pm")).toBeNull();
    expect(parseSearchTime(null)).toBeNull();
  });

  it("falls back to 20:00 for a missing or malformed stored time", () => {
    expect(searchTimeOrDefault("07:30")).toBe("07:30");
    expect(searchTimeOrDefault("25:00")).toBe("20:00");
    expect(searchTimeOrDefault(undefined)).toBe("20:00");
  });
});

describe("isRunDue", () => {
  it("is not due before the scheduled time", () => {
    expect(isRunDue(at(19, 59), "20:00", null)).toBe(false);
  });

  it("is due after the scheduled time when there was no run today", () => {
    expect(isRunDue(at(20, 1), "20:00", null)).toBe(true);
    expect(isRunDue(at(20, 1), "20:00", at(9).toISOString())).toBe(true);
  });

  it("runs once a day: not due again after today's run", () => {
    expect(isRunDue(at(21), "20:00", at(20, 0).toISOString())).toBe(false);
  });

  it("never runs on a malformed time", () => {
    expect(isRunDue(at(21), "nope", null)).toBe(false);
  });
});

describe("nextRunAt", () => {
  it("is today when the time is still ahead, otherwise tomorrow", () => {
    expect(nextRunAt(at(10), "20:00")?.getDate()).toBe(29);
    expect(nextRunAt(at(21), "20:00")?.getDate()).toBe(30);
  });
});

const job = (id: string, score: number | null): ScoredJob => ({ id, title: `Job ${id}`, employer: "ACME", score });

describe("diffRuns", () => {
  it("treats everything as new on the first run", () => {
    const diff = diffRuns([job("a", 60)], null);
    expect(diff.firstRun).toBe(true);
    expect(diff.added).toHaveLength(1);
  });

  it("finds new jobs and score changes, biggest gain first", () => {
    const diff = diffRuns([job("a", 70), job("b", 50), job("c", 90), job("d", 40)], { a: 60, b: 55, c: 60 });
    expect(diff.added.map((j) => j.id)).toEqual(["d"]);
    expect(diff.movedUp.map((j) => [j.id, j.previous])).toEqual([["c", 60], ["a", 60]]);
    expect(diff.movedDown.map((j) => j.id)).toEqual(["b"]);
  });

  it("ignores unscored jobs", () => {
    expect(diffRuns([job("a", null)], { a: 50 }).movedDown).toEqual([]);
  });
});

describe("buildReport", () => {
  const base = {
    name: "Alex Kovac",
    email: "alex@example.com",
    runAt: at(20),
    trigger: "schedule" as const,
    total: 8,
    top: [job("a", 70)],
    topGap: { name: "Python", demand: 4, avgScoreGain: 12 },
    awaitingReplies: 2,
    snapshotDate: "28 Nov 2026",
    appUrl: "http://localhost:3000",
  };

  it("addresses the student and summarises the run with real numbers", () => {
    const report = buildReport({ ...base, diff: diffRuns([job("a", 70)], null) });
    expect(report.to).toBe("alex@example.com");
    expect(report.subject).toContain("8 jobs match your profile");
    expect(report.body).toContain("Hi Alex,");
    expect(report.body).toContain("Skill to build next: Python — 4 of 8 jobs");
    expect(report.body).toContain("2 application(s) are still waiting");
  });

  it("explains what moved up since the previous run", () => {
    const report = buildReport({ ...base, diff: diffRuns([job("a", 70)], { a: 55 }) });
    expect(report.subject).toContain("0 new, 1 moved up");
    expect(report.body).toContain("(was 55)");
  });

  it("reports jobs that left the search, and blames the preferences when nothing matches", () => {
    const report = buildReport({ ...base, total: 0, top: [], diff: diffRuns([], { a: 70, b: 40 }) });
    expect(report.subject).toContain("2 jobs left your search");
    expect(report.body).toContain("no job matches your search preferences");
  });

  it("lists what Auto mode sent and what it could not send", () => {
    const report = buildReport({
      ...base,
      diff: diffRuns([job("a", 92)], null),
      autoSend: { threshold: 90, sent: [{ title: "Java Developer", score: 92 }], failed: [{ title: "QA", reason: "JobBoard failed" }] },
    });
    expect(report.body).toContain("Auto mode (match 90 or higher, max 5 per run):");
    expect(report.body).toContain("- sent to JobBoard (SIMULATED portal): Java Developer · 92/100");
    expect(report.body).toContain("- not sent: QA — JobBoard failed");
  });

  it("says when Auto mode sent nothing, or why it could not run", () => {
    expect(autoSendLines({ threshold: 90, sent: [], failed: [] })).toContain("- no new job reached 90 — nothing was sent");
    expect(autoSendLines({ threshold: 90, sent: [], failed: [], blocked: "verify a skill first" })).toEqual([
      "Auto mode (match 90 or higher, max 5 per run):",
      "- nothing was sent: verify a skill first",
    ]);
    expect(buildReport({ ...base, diff: diffRuns([job("a", 70)], null) }).body).not.toContain("Auto mode");
  });
});
