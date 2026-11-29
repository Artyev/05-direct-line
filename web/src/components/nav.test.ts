import { describe, expect, it } from "vitest";
import { NAV, pageFor, sectionFor, tabFor } from "./nav";

describe("navigation", () => {
  it("maps grouped pages to their section", () => {
    expect(sectionFor("/reports")?.label).toBe("Jobs");
    expect(sectionFor("/jobs/5393971")?.label).toBe("Jobs");
    expect(sectionFor("/goals")?.label).toBe("Skills");
    expect(sectionFor("/interview")?.label).toBe("Profile");
    expect(sectionFor("/integrations")?.label).toBe("Profile");
    expect(sectionFor("/preferences")?.label).toBe("Preferences");
    expect(sectionFor("/resume")?.label).toBe("Jobs");
    expect(sectionFor("/board")).toBeNull();
  });

  it("finds the open tab", () => {
    expect(tabFor("/goals")?.label).toBe("Weekly goals");
    expect(tabFor("/jobs/123")?.label).toBe("Matches");
    expect(tabFor("/resume")?.label).toBe("Matches");
    expect(tabFor("/applications")).toBeNull();
  });

  it("keeps the tailored resume out of the menu", () => {
    expect(NAV.map((section) => section.label)).toEqual(["Jobs", "Skills", "Profile", "Applications"]);
    expect(pageFor("/resume")?.label).toBe("Tailored resume");
    expect(pageFor("/jobs")).toBeNull();
  });
});
