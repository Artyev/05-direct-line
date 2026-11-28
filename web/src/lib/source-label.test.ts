import { describe, expect, it } from "vitest";
import { sourceLabel } from "./source-label";

describe("sourceLabel", () => {
  it("labels a resume source", () => {
    expect(sourceLabel({ source_kind: "cv", source_ref: "Alex_Kovac_CV.pdf" })).toBe("Resume");
  });

  it("labels a local Claude Code session", () => {
    expect(sourceLabel({ source_kind: "claude_code", source_ref: "Claude Code session 2026-11-12" })).toBe(
      "Local Claude Code session",
    );
  });

  it("labels a local Codex session", () => {
    expect(sourceLabel({ source_kind: "codex", source_ref: "Codex session 2026-11-20" })).toBe("Local Codex session");
  });

  it("labels a manually added skill", () => {
    expect(sourceLabel({ source_kind: "manual", source_ref: null })).toBe("Added manually");
  });

  it("falls back to a generic git label without a reference", () => {
    expect(sourceLabel({ source_kind: "git", source_ref: null })).toBe("Git repository");
    expect(sourceLabel({ source_kind: "git", source_ref: "   " })).toBe("Git repository");
  });

  it("formats a git ref with repo and file", () => {
    expect(
      sourceLabel({
        source_kind: "git",
        source_ref: "github.com/alex-k/partner-api · .github/workflows/ci.yml",
      }),
    ).toBe("GitHub · alex-k/partner-api · .github/workflows/ci.yml");
  });

  it("formats a git ref with only a repo", () => {
    expect(sourceLabel({ source_kind: "git", source_ref: "github.com/alex-k/partner-api" })).toBe(
      "GitHub · alex-k/partner-api",
    );
  });

  it("strips a clone URL down to host and path", () => {
    expect(sourceLabel({ source_kind: "git", source_ref: "https://gitlab.com/team/service.git" })).toBe(
      "GitLab · team/service",
    );
    expect(sourceLabel({ source_kind: "git", source_ref: "git@github.com:alex-k/partner-api.git" })).toBe(
      "Git · alex-k/partner-api",
    );
  });

  it("keeps a bare owner/repo reference readable", () => {
    expect(sourceLabel({ source_kind: "git", source_ref: "alex-k/partner-api" })).toBe("GitHub · alex-k/partner-api");
  });
});
