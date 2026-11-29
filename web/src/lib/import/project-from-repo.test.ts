import { describe, expect, it } from "vitest";
import { projectFromRepo } from "./project-from-repo";

const found = { name: "partner-api", url: "https://github.com/alex-k/partner-api.git", isPublic: true, description: "REST API" };

describe("projectFromRepo", () => {
  it("creates an unverified git project with a normalised public URL", () => {
    expect(projectFromRepo(found, [])).toEqual({
      name: "partner-api",
      url: "github.com/alex-k/partner-api",
      isPublic: true,
      description: "REST API",
      sourceKind: "git",
      verified: false,
    });
  });

  it("skips a repository the profile already has (same URL or same name)", () => {
    expect(projectFromRepo(found, [{ name: "Partner API", url: "github.com/alex-k/partner-api" }])).toBeNull();
    expect(projectFromRepo(found, [{ name: "PARTNER-API", url: null }])).toBeNull();
  });

  it("never stores a URL for a private repository", () => {
    expect(projectFromRepo({ ...found, isPublic: false }, [])?.url).toBeNull();
  });
});
