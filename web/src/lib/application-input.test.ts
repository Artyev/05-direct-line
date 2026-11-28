import { describe, expect, it } from "vitest";
import {
  CV_MAX_BYTES,
  parseApiApplication,
  validateCandidate,
  validateCoverLetter,
  validateCv,
  validateMatchScore,
} from "./application-input";

const validBody = {
  offer_id: "5378949",
  candidate: { name: "Alex Kovac", email: "alex.kovac@example.com" },
  cv_text: "Java developer, Spring Boot, PostgreSQL",
  cover_letter: "Dobrý deň, ...",
  mode: "review",
  match_score: 86,
};

describe("validateCandidate", () => {
  it("accepts a normal name and e-mail", () => {
    expect(validateCandidate("Alex Kovac", "alex@example.com")).toEqual({});
  });
  it("rejects a one-letter name and a malformed e-mail", () => {
    expect(validateCandidate(" A ", "alex@")).toEqual({
      name: "Enter your full name.",
      email: "Enter a valid e-mail address.",
    });
  });
});

describe("validateCv", () => {
  it("requires a file or pasted text", () => {
    expect(validateCv(null, "  ")).toMatch(/Attach a CV/);
  });
  it("accepts a PDF within the size limit", () => {
    expect(validateCv({ mime: "application/pdf", size: 1000 }, null)).toBeUndefined();
  });
  it("rejects other file types and oversized files", () => {
    expect(validateCv({ mime: "image/png", size: 1000 }, null)).toMatch(/PDF or Word/);
    expect(validateCv({ mime: "application/pdf", size: CV_MAX_BYTES + 1 }, null)).toMatch(/5 MB/);
  });
});

describe("validateCoverLetter / validateMatchScore", () => {
  it("limits cover letter length", () => {
    expect(validateCoverLetter("x".repeat(10_001))).toMatch(/too long/);
    expect(validateCoverLetter(null)).toBeUndefined();
  });
  it("allows a missing score or an integer 0..100 only", () => {
    expect(validateMatchScore(undefined)).toBeUndefined();
    expect(validateMatchScore(0)).toBeUndefined();
    expect(validateMatchScore(100)).toBeUndefined();
    expect(validateMatchScore(101)).toBeDefined();
    expect(validateMatchScore(55.5)).toBeDefined();
    expect(validateMatchScore("90")).toBeDefined();
  });
});

describe("parseApiApplication", () => {
  it("parses a valid Direct Line request", () => {
    const r = parseApiApplication(validBody);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toMatchObject({
        offerId: "5378949",
        name: "Alex Kovac",
        source: "direct-line",
        mode: "review",
        matchScore: 86,
        cv: null,
      });
    }
  });

  it("decodes a base64 CV", () => {
    const pdf = Buffer.from("%PDF-1.4 test").toString("base64");
    const r = parseApiApplication({ ...validBody, cv_text: undefined, cv: { filename: "cv.pdf", mime: "application/pdf", base64: pdf } });
    expect(r.ok && r.value.cv?.bytes.byteLength).toBe(13);
  });

  it.each([null, [], "text", 42])("rejects a non-object body (%j) instead of crashing", (body) => {
    expect(parseApiApplication(body)).toEqual({ ok: false, errors: { offer: "Body must be a JSON object." } });
  });

  it("reports every invalid field at once", () => {
    const r = parseApiApplication({ candidate: "nope", mode: "send-everything", match_score: 150 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["cv", "email", "matchScore", "mode", "name", "offer"]);
  });
});
