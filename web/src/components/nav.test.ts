import { describe, expect, it } from "vitest";
import { sectionFor, tabFor } from "./nav";

describe("navigation", () => {
  it("maps grouped pages to their section", () => {
    expect(sectionFor("/reports")?.label).toBe("Jobs");
    expect(sectionFor("/jobs/5393971")?.label).toBe("Jobs");
    expect(sectionFor("/goals")?.label).toBe("Skills");
    expect(sectionFor("/interview")?.label).toBe("Profile");
    expect(sectionFor("/integrations")?.label).toBe("Profile");
    expect(sectionFor("/preferences")?.label).toBe("Preferences");
    expect(sectionFor("/board")).toBeNull();
  });

  it("finds the open tab", () => {
    expect(tabFor("/goals")?.label).toBe("Weekly goals");
    expect(tabFor("/jobs/123")?.label).toBe("Matches");
    expect(tabFor("/resume")).toBeNull();
  });
});
