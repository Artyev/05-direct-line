// web/src/lib/receipt.test.ts
// Unit tests for the Hassle Receipt math: median, minute differences, the manual range and the
// empty state. No database, no network.
import { describe, expect, it } from "vitest";
import { buildReceipt, formatMinutes, SEARCH_CONTEXT, MANUAL_MINUTES_MAX, MANUAL_MINUTES_MIN, median, minutesBetween } from "./receipt";

describe("median", () => {
  it("returns null for an empty list", () => {
    expect(median([])).toBeNull();
  });

  it("returns the middle value for an odd count", () => {
    expect(median([30, 10, 20])).toBe(20);
  });

  it("averages the two middle values for an even count", () => {
    expect(median([40, 10, 30, 20])).toBe(25);
  });
});

describe("minutesBetween", () => {
  it("counts whole minutes", () => {
    expect(minutesBetween("2026-11-28T10:00:00Z", "2026-11-28T10:12:00Z")).toBe(12);
  });

  it("rejects a reversed range", () => {
    expect(minutesBetween("2026-11-28T10:12:00Z", "2026-11-28T10:00:00Z")).toBeNull();
  });

  it("rejects an unparseable timestamp", () => {
    expect(minutesBetween("not a date", "2026-11-28T10:00:00Z")).toBeNull();
  });
});

describe("buildReceipt", () => {
  it("computes the median minutes and the manual range", () => {
    const receipt = buildReceipt({
      applications: [
        { resumeGeneratedAt: "2026-11-28T10:00:00Z", sentAt: "2026-11-28T10:03:00Z", removedClaims: 1 },
        { resumeGeneratedAt: "2026-11-28T11:00:00Z", sentAt: "2026-11-28T11:08:00Z", removedClaims: 0 },
        { resumeGeneratedAt: "2026-11-28T12:00:00Z", sentAt: "2026-11-28T13:00:00Z", removedClaims: 2 },
      ],
      offersScreened: 418,
      skillsVerified: 6,
    });

    expect(receipt.applications).toBe(3);
    expect(receipt.medianMinutes).toBe(8);
    expect(receipt.manualMinutesMin).toBe(3 * MANUAL_MINUTES_MIN);
    expect(receipt.manualMinutesMax).toBe(3 * MANUAL_MINUTES_MAX);
    expect(receipt.removedClaims).toBe(3);
    expect(receipt.offersScreened).toBe(418);
    expect(receipt.skillsVerified).toBe(6);
    expect(receipt.savedMinutesMin).toBe(30 - 24);
    expect(receipt.savedMinutesMax).toBe(90 - 24);
    expect(receipt.empty).toBe(false);
  });

  it("is empty without applications", () => {
    const receipt = buildReceipt({ applications: [], offersScreened: 112, skillsVerified: 2 });

    expect(receipt.empty).toBe(true);
    expect(receipt.applications).toBe(0);
    expect(receipt.medianMinutes).toBeNull();
    expect(receipt.manualMinutesMin).toBe(0);
    expect(receipt.manualMinutesMax).toBe(0);
    expect(receipt.savedMinutesMin).toBe(0);
    expect(receipt.savedMinutesMax).toBe(0);
  });

  it("skips applications without a generated timestamp", () => {
    const receipt = buildReceipt({
      applications: [{ resumeGeneratedAt: null, sentAt: "2026-11-28T10:00:00Z", removedClaims: 0 }],
      offersScreened: 10,
      skillsVerified: 1,
    });

    expect(receipt.applications).toBe(1);
    expect(receipt.medianMinutes).toBeNull();
    expect(receipt.savedMinutesMin).toBe(MANUAL_MINUTES_MIN);
    expect(receipt.savedMinutesMax).toBe(MANUAL_MINUTES_MAX);
  });
});

describe("formatMinutes", () => {
  it("shows a sub-minute review as '< 1 min', never as 0", () => {
    expect(formatMinutes(0.2)).toBe("< 1 min");
    expect(formatMinutes(12.4)).toBe("12 min");
    expect(formatMinutes(null)).toBe("—");
  });
});

describe("SEARCH_CONTEXT", () => {
  it("matches the pitch deck figures and labels every one", () => {
    expect(SEARCH_CONTEXT.map((figure) => figure.value)).toEqual(["10–30 min", "102 days", "10–100 hours"]);
    expect(SEARCH_CONTEXT.every((figure) => figure.source.length > 0)).toBe(true);
  });
});
