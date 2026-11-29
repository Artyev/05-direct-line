import { describe, expect, it } from "vitest";
import {
  describeFilters,
  familyLabel,
  formatLocation,
  formatSalary,
  languageRows,
  isQuotedEvidence,
  visibleFlags,
  workModeLabel,
} from "./job-display";
import { parseJobQuery } from "./job-filters";
import type { JobFlag } from "./jobs";
import type { LanguageReq, ReqMatch } from "./matching";

const flag = (name: string): JobFlag => ({
  flag: name,
  severity: "warning",
  label: name,
  message: "message",
  evidence: null,
});

describe("familyLabel", () => {
  it("maps known families", () => {
    expect(familyLabel("backend")).toBe("Java/Backend");
    expect(familyLabel("devops_cloud")).toBe("DevOps / Cloud");
  });

  it("falls back for unknown or missing families", () => {
    expect(familyLabel(null)).toBe("—");
    expect(familyLabel("astronaut")).toBe("—");
  });
});

describe("workModeLabel", () => {
  it("labels known modes and ignores unknown ones", () => {
    expect(workModeLabel("onsite")).toBe("On-site");
    expect(workModeLabel("spaceship")).toBeNull();
    expect(workModeLabel(null)).toBeNull();
  });
});

describe("formatLocation", () => {
  it("joins city and work mode", () => {
    expect(formatLocation({ city: "Bratislava", work_mode: "hybrid" })).toBe("Bratislava · Hybrid");
  });

  it("handles a missing city", () => {
    expect(formatLocation({ city: null, work_mode: "remote" })).toBe("Remote");
  });

  it("handles an unknown work mode", () => {
    expect(formatLocation({ city: "Košice", work_mode: "spaceship" })).toBe("Košice");
  });

  it("falls back when nothing is known", () => {
    expect(formatLocation({ city: null, work_mode: null })).toBe("Location not listed");
  });
});

describe("formatSalary", () => {
  it("returns the offer text", () => {
    expect(formatSalary("2 000 € / month")).toBe("2 000 € / month");
  });

  it("uses the fallback for blank text", () => {
    expect(formatSalary(null)).toBe("Not listed");
    expect(formatSalary("   ", "Salary not listed")).toBe("Salary not listed");
  });
});

describe("visibleFlags", () => {
  it("hides salary_vs_market and keeps the rest", () => {
    const flags = [flag("salary_vs_market"), flag("seniority_mismatch")];
    expect(visibleFlags(flags).map((item) => item.flag)).toEqual(["seniority_mismatch"]);
  });

  it("returns an empty list when everything is hidden", () => {
    expect(visibleFlags([flag("salary_vs_market")])).toEqual([]);
  });

  it("shows 'junior but asks for years' only together with the offer's own words", () => {
    const quoted = { ...flag("junior_requires_experience"), evidence: "Počet rokov praxe: 2" };
    const derived = { ...flag("junior_requires_experience"), evidence: "min_years_experience=2 (from offer text)" };
    expect(visibleFlags([quoted, derived])).toEqual([quoted]);
    expect(isQuotedEvidence(quoted)).toBe(true);
    expect(isQuotedEvidence({ ...flag("reposted"), evidence: "published: 2026-11-02" })).toBe(false);
  });
});

describe("languageRows", () => {
  it("attaches the level from the language list", () => {
    const matches: ReqMatch[] = [
      { requirement: { name: "English", requirement: "must", evidence: "" }, status: "verified" },
    ];
    const languages: LanguageReq[] = [{ language: "English", level: "B2", requirement: "must" }];
    expect(languageRows(matches, languages)).toEqual([
      { name: "English", level: "B2", status: "verified", via: null },
    ]);
  });

  it("keeps a null level when the offer states none", () => {
    const matches: ReqMatch[] = [
      { requirement: { name: "German", requirement: "nice", evidence: "" }, status: "missing" },
    ];
    expect(languageRows(matches, [])).toEqual([
      { name: "German", level: null, status: "missing", via: null },
    ]);
  });
});

describe("describeFilters", () => {
  it("lists nothing for an empty query", () => {
    expect(describeFilters(parseJobQuery({}))).toEqual([]);
  });

  it("lists only the active filters", () => {
    expect(describeFilters(parseJobQuery({ q: "java", family: "backend", minScore: "70" }))).toEqual([
      'search "java"',
      "role Java/Backend",
      "match score 70+",
    ]);
  });
});
