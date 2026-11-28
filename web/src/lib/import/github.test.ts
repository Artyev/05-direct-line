import { describe, expect, it } from "vitest";
import { parseGithubUrl } from "./github";

describe("parseGithubUrl", () => {
  it("accepts common forms", () => {
    expect(parseGithubUrl("https://github.com/o/r")).toEqual({ owner: "o", repo: "r" });
    expect(parseGithubUrl("github.com/o/r.git")).toEqual({ owner: "o", repo: "r" });
    expect(parseGithubUrl("https://github.com/o/r/")).toEqual({ owner: "o", repo: "r" });
  });

  it("rejects other hosts and deeper paths", () => {
    expect(parseGithubUrl("https://gitlab.com/o/r")).toBeNull();
    expect(parseGithubUrl("https://github.com/o/r/tree/main")).toBeNull();
    expect(parseGithubUrl("not a url")).toBeNull();
  });
});

