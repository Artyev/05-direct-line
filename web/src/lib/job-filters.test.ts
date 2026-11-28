import { describe, expect, it } from "vitest";
import {
  buildJobsHref,
  hasActiveFilters,
  PAGE_SIZE,
  paginate,
  parseJobQuery,
  REMOTE_CITY,
  resolveLocationFilter,
} from "./job-filters";

const empty = parseJobQuery({});

describe("parseJobQuery", () => {
  it("returns defaults for empty params", () => {
    expect(empty).toEqual({
      q: null,
      city: null,
      workMode: null,
      minScore: null,
      sort: "match",
      family: null,
      page: 1,
    });
  });

  it("keeps valid values and trims text", () => {
    const query = parseJobQuery({
      q: " java ",
      city: "Bratislava",
      workMode: "remote",
      minScore: "70",
      sort: "newest",
      family: "backend",
      page: "3",
    });
    expect(query).toEqual({
      q: "java",
      city: "Bratislava",
      workMode: "remote",
      minScore: 70,
      sort: "newest",
      family: "backend",
      page: 3,
    });
  });

  it("ignores unknown values", () => {
    const query = parseJobQuery({
      workMode: "teleport",
      minScore: "42",
      sort: "cheapest",
      family: "astronaut",
      page: "0",
    });
    expect(query.workMode).toBeNull();
    expect(query.minScore).toBeNull();
    expect(query.sort).toBe("match");
    expect(query.family).toBeNull();
    expect(query.page).toBe(1);
  });

  it("uses the first value of repeated params and drops blanks", () => {
    const query = parseJobQuery({ q: ["devops", "java"], city: "   " });
    expect(query.q).toBe("devops");
    expect(query.city).toBeNull();
  });

  it("caps long search text", () => {
    expect(parseJobQuery({ q: "x".repeat(200) }).q).toHaveLength(80);
  });

  it("rejects negative and fractional pages", () => {
    expect(parseJobQuery({ page: "-2" }).page).toBe(1);
    expect(parseJobQuery({ page: "2.5" }).page).toBe(1);
  });
});

describe("hasActiveFilters", () => {
  it("is false without filters and true with any filter", () => {
    expect(hasActiveFilters(empty)).toBe(false);
    expect(hasActiveFilters(parseJobQuery({ family: "backend" }))).toBe(true);
    expect(hasActiveFilters(parseJobQuery({ minScore: "50" }))).toBe(true);
    expect(hasActiveFilters(parseJobQuery({ q: "java" }))).toBe(true);
  });
});

describe("resolveLocationFilter", () => {
  it("maps the Remote pseudo-city to the remote work model", () => {
    expect(resolveLocationFilter(parseJobQuery({ city: REMOTE_CITY }))).toEqual({
      city: null,
      workMode: "remote",
    });
  });

  it("passes a real city and work model through", () => {
    expect(resolveLocationFilter(parseJobQuery({ city: "Košice", workMode: "hybrid" }))).toEqual({
      city: "Košice",
      workMode: "hybrid",
    });
  });
});

describe("buildJobsHref", () => {
  it("builds a clean href for defaults", () => {
    expect(buildJobsHref(empty)).toBe("/jobs");
  });

  it("keeps filters and resets the page", () => {
    const query = parseJobQuery({ q: "java", family: "backend", page: "2" });
    expect(buildJobsHref(query, { page: 1 })).toBe("/jobs?q=java&family=backend");
  });

  it("clears a filter with null", () => {
    const query = parseJobQuery({ family: "backend" });
    expect(buildJobsHref(query, { family: null })).toBe("/jobs");
  });

  it("serialises score, work model and sort", () => {
    const query = parseJobQuery({ workMode: "remote", minScore: "85", sort: "newest" });
    expect(buildJobsHref(query)).toBe("/jobs?workMode=remote&minScore=85&sort=newest");
  });
});

describe("paginate", () => {
  it("handles an empty result", () => {
    expect(paginate(0, 1)).toEqual({ page: 1, pageCount: 1, start: 0, end: 0, offset: 0 });
  });

  it("computes the window of the last page", () => {
    expect(paginate(PAGE_SIZE * 2 + 5, 3)).toEqual({
      page: 3,
      pageCount: 3,
      start: 41,
      end: 45,
      offset: 40,
    });
  });

  it("clamps out-of-range pages", () => {
    expect(paginate(45, 99).page).toBe(3);
    expect(paginate(45, 0).page).toBe(1);
  });
});
