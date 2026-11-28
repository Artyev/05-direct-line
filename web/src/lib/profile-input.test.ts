import { describe, expect, it } from "vitest";
import {
  validatePrefs,
  validateProfileIdentity,
  validateProjectInput,
  validateSkillInput,
} from "./profile-input";

const prefs = {
  families: ["backend", "devops_cloud"],
  cities: ["Bratislava"],
  workModes: ["remote", "hybrid", "onsite"],
  minSalaryEur: null,
  juniorOnly: true,
  sendMode: "review",
  autoThreshold: 85,
};

describe("validateProfileIdentity", () => {
  it("accepts a valid identity and trims it", () => {
    const result = validateProfileIdentity({
      name: " Alex Kovac ",
      email: "alex.kovac@example.com",
      city: "Bratislava",
      headline: "Junior Java developer",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.name).toBe("Alex Kovac");
  });

  it("reports every invalid field at once", () => {
    const result = validateProfileIdentity({ name: "", email: "bad@", city: "x".repeat(81), headline: "x".repeat(81) });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["city", "email", "headline", "name"]);
  });

  it("requires only the name; e-mail, city and headline are optional", () => {
    const result = validateProfileIdentity({ name: "Alex", email: "", city: "", headline: "" });
    expect(result).toEqual({ ok: true, value: { name: "Alex", email: "", city: "", headline: "" } });
  });

  it("rejects non-objects instead of throwing", () => {
    expect(validateProfileIdentity(null).ok).toBe(false);
    expect(validateProfileIdentity("Alex").ok).toBe(false);
  });
});

describe("validatePrefs", () => {
  it("accepts the defaults", () => {
    expect(validatePrefs(prefs)).toEqual({ ok: true, value: prefs });
  });

  it("rejects an unknown family and an out-of-range threshold", () => {
    const result = validatePrefs({ ...prefs, families: ["astronaut"], autoThreshold: 140 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["autoThreshold", "families"]);
  });

  it("rejects a negative salary and an empty work-mode list", () => {
    const result = validatePrefs({ ...prefs, minSalaryEur: -1, workModes: [] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["minSalaryEur", "workModes"]);
  });

  it("accepts a null salary but rejects a fractional threshold", () => {
    expect(validatePrefs({ ...prefs, minSalaryEur: null }).ok).toBe(true);
    expect(validatePrefs({ ...prefs, autoThreshold: 84.5 }).ok).toBe(false);
  });

  it("rejects an unknown send mode", () => {
    expect(validatePrefs({ ...prefs, sendMode: "send-everything" }).ok).toBe(false);
  });
});

describe("validateSkillInput", () => {
  it("accepts a verified skill with evidence", () => {
    const result = validateSkillInput({
      name: "Java",
      status: "verified",
      sourceKind: "cv",
      sourceRef: "Alex_Kovac_CV.pdf",
      evidence: "Built a REST API in Java 17",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.sourceRef).toBe("Alex_Kovac_CV.pdf");
  });

  it("rejects unknown enums and an empty name", () => {
    const result = validateSkillInput({ name: " ", status: "maybe", sourceKind: "linkedin" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["name", "sourceKind", "status"]);
  });

  it("turns blank optional text into null", () => {
    const result = validateSkillInput({ name: "Linux", status: "verified", sourceKind: "manual", evidence: "  " });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.evidence).toBeNull();
  });
});

describe("validateProjectInput", () => {
  it("accepts a public repository", () => {
    const result = validateProjectInput({
      name: "Partner API",
      url: "github.com/alex-k/partner-api",
      isPublic: true,
      sourceKind: "git",
      verified: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.isPublic).toBe(true);
  });

  it("defaults the booleans and accepts a missing url", () => {
    const result = validateProjectInput({ name: "Route planner", sourceKind: "git" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.isPublic).toBe(false);
      expect(result.value.verified).toBe(false);
      expect(result.value.url).toBeNull();
    }
  });

  it("rejects a malformed url and an unknown source", () => {
    const result = validateProjectInput({ name: "X", url: "not a url", sourceKind: "ftp" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["sourceKind", "url"]);
  });
});
