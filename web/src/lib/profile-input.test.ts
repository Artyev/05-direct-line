import { describe, expect, it } from "vitest";
import {
  validateManualSkill,
  validatePrefs,
  validateProfileIdentity,
  validateSkillDecision,
} from "./profile-input";

describe("validateProfileIdentity", () => {
  it("accepts a minimal profile with no email", () => {
    const result = validateProfileIdentity({ name: "Alex", email: "", city: "", headline: "" });
    expect(result.ok).toBe(true);
  });

  it("rejects an invalid email", () => {
    const result = validateProfileIdentity({ name: "Alex", email: "not-an-email" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.email).toBeDefined();
  });

  it("requires a name", () => {
    const result = validateProfileIdentity({ name: "   " });
    expect(result.ok).toBe(false);
  });
});

describe("validatePrefs", () => {
  const base = {
    families: ["backend"],
    cities: ["Bratislava"],
    workModes: ["remote"],
    minSalaryEur: null,
    juniorOnly: true,
    sendMode: "review",
    autoThreshold: 85,
  };

  it("accepts valid prefs", () => {
    expect(validatePrefs(base).ok).toBe(true);
  });

  it("rejects an out-of-range threshold", () => {
    const result = validatePrefs({ ...base, autoThreshold: 150 });
    expect(result.ok).toBe(false);
  });

  it("rejects an unknown family", () => {
    const result = validatePrefs({ ...base, families: ["nope"] });
    expect(result.ok).toBe(false);
  });

  it("requires at least one work mode", () => {
    const result = validatePrefs({ ...base, workModes: [] });
    expect(result.ok).toBe(false);
  });
});

describe("validateManualSkill", () => {
  it("accepts a valid manual skill", () => {
    const result = validateManualSkill({
      name: "Docker",
      contribution: "Wrote Dockerfiles for two side projects",
      status: "verified",
      projectName: "",
    });
    expect(result.ok).toBe(true);
  });

  it("rejects a too-short contribution", () => {
    const result = validateManualSkill({ name: "Docker", contribution: "ok", status: "verified" });
    expect(result.ok).toBe(false);
  });

  it("rejects a too-long contribution", () => {
    const result = validateManualSkill({
      name: "Docker",
      contribution: "x".repeat(301),
      status: "verified",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects needs_review as a manual status", () => {
    const result = validateManualSkill({ name: "Docker", contribution: "did stuff", status: "needs_review" });
    expect(result.ok).toBe(false);
  });
});

describe("validateSkillDecision", () => {
  it("requires a contribution for verified", () => {
    const result = validateSkillDecision({ key: "docker", status: "verified", contribution: "" });
    expect(result.ok).toBe(false);
  });

  it("requires a contribution for partial", () => {
    const result = validateSkillDecision({ key: "docker", status: "partial", contribution: "  " });
    expect(result.ok).toBe(false);
  });

  it("allows an empty contribution for no_experience", () => {
    const result = validateSkillDecision({ key: "docker", status: "no_experience", contribution: "" });
    expect(result.ok).toBe(true);
  });

  it("rejects a too-long contribution", () => {
    const result = validateSkillDecision({ key: "docker", status: "verified", contribution: "x".repeat(301) });
    expect(result.ok).toBe(false);
  });
});
