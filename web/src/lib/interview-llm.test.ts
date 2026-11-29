import { describe, expect, it } from "vitest";
import {
  classifyAnswer,
  parseUpdate,
  skillInText,
  validateClassification,
  validateUpdate,
  type LlmFn,
} from "./interview-llm";

/** Fake LLM: returns `value` through the caller's validator, like chatJson does. */
const fakeLlm = (value: unknown): LlmFn =>
  (async (_system: string, _user: string, validate: (raw: unknown) => unknown) => {
    const parsed = validate(value);
    return parsed === null ? { ok: false, error: "shape" } : { ok: true, value: parsed };
  }) as LlmFn;

const failingLlm: LlmFn = (async () => ({ ok: false, error: "LLM is not configured" })) as LlmFn;

const question = { skillName: "Docker", question: "What did you do with Docker?", evidence: "add a Dockerfile", actor: "ai" };

describe("validateClassification", () => {
  it("accepts a clean verified answer", () => {
    expect(
      validateClassification({ decision: "verified", contribution: "I wrote the Dockerfile myself", reason: "own work" }, "I wrote the Dockerfile myself"),
    ).toEqual({ decision: "verified", contribution: "I wrote the Dockerfile myself", reason: "own work" });
  });

  it("turns an unknown decision into unclear", () => {
    expect(validateClassification({ decision: "expert", contribution: "lots" }, "lots").decision).toBe("unclear");
    expect(validateClassification("not an object", "x").decision).toBe("unclear");
  });

  it("needs a contribution of at least 3 characters for verified / partial", () => {
    expect(validateClassification({ decision: "verified", contribution: "ok" }, "I did it").decision).toBe("unclear");
    expect(validateClassification({ decision: "partial" }, "I did it").decision).toBe("unclear");
    expect(validateClassification({ decision: "no_experience" }, "nope").decision).toBe("no_experience");
  });

  it("caps the contribution at 200 characters", () => {
    const long = "x".repeat(400);
    expect(validateClassification({ decision: "verified", contribution: long }, "I built it").contribution).toHaveLength(200);
  });

  describe("denial rule", () => {
    it("a denial with an own action can be at most partial", () => {
      const answer = "AI wrote the Dockerfile, I ran the containers locally";
      expect(validateClassification({ decision: "verified", contribution: "ran the containers locally" }, answer).decision).toBe("partial");
      expect(validateClassification({ decision: "partial", contribution: "ran the containers locally" }, answer).decision).toBe("partial");
    });

    it("a denial without an own action becomes no_experience", () => {
      for (const answer of ["AI did it", "Claude wrote all of it", "I never touched Docker", "didn't do anything there"]) {
        expect(validateClassification({ decision: "verified", contribution: "set up Docker" }, answer).decision).toBe("no_experience");
        expect(validateClassification({ decision: "partial", contribution: "set up Docker" }, answer).decision).toBe("no_experience");
      }
    });

    it("leaves answers without a denial alone", () => {
      expect(validateClassification({ decision: "verified", contribution: "wrote it" }, "I wrote the compose file").decision).toBe("verified");
    });
  });
});

describe("classifyAnswer", () => {
  it("validates the LLM's answer with the code rules", async () => {
    const result = await classifyAnswer(question, "The AI did it", fakeLlm({ decision: "verified", contribution: "Docker setup" }));
    expect(result).toEqual({ ok: true, classification: { decision: "no_experience", contribution: "Docker setup", reason: "" } });
  });

  it("returns unclear (so the bot asks one follow-up) for a vague answer", async () => {
    const result = await classifyAnswer(question, "hmm, kind of", fakeLlm({ decision: "unclear", contribution: "", reason: "vague" }));
    expect(result.ok && result.classification.decision).toBe("unclear");
  });

  it("returns a typed error when the LLM is unavailable", async () => {
    expect(await classifyAnswer(question, "I wrote it", failingLlm)).toEqual({
      ok: false,
      error: "llm_unavailable",
      detail: "LLM is not configured",
    });
  });
});

describe("skillInText", () => {
  it("matches case-insensitively and short names only as whole words", () => {
    expect(skillInText("React", "add react, I built the frontend")).toBe(true);
    expect(skillInText("Go", "I learned Go last month")).toBe(true);
    expect(skillInText("Go", "I got better at Python")).toBe(false);
    expect(skillInText("C#", "I wrote a C# tool")).toBe(true);
    expect(skillInText("Vue", "")).toBe(false);
  });
});

describe("validateUpdate / parseUpdate", () => {
  const text = "add React, I built the frontend of my diploma project myself";

  it("accepts an add whose skill occurs in the text", async () => {
    const result = await parseUpdate(
      text,
      fakeLlm({ action: "add", skill: "React", status: "verified", contribution: "built the frontend of my diploma project" }),
    );
    expect(result).toEqual({
      ok: true,
      update: { action: "add", skill: "React", status: "verified", contribution: "built the frontend of my diploma project" },
    });
  });

  it("rejects a hallucinated skill that is not in the text", async () => {
    const result = await parseUpdate(text, fakeLlm({ action: "add", skill: "Angular", status: "verified", contribution: "built it" }));
    expect(result.ok && result.update).toBeNull();
    expect(result.ok && !result.update && result.reason).toMatch(/couldn't find that skill name/);
  });

  it("accepts a status correction without a contribution", () => {
    expect(validateUpdate({ action: "set_status", skill: "PHP", status: "no_experience" }, "I no longer use PHP")).toEqual({
      update: { action: "set_status", skill: "PHP", status: "no_experience", contribution: "" },
    });
  });

  it("rejects unknown actions, statuses, over-long names and missing contributions", () => {
    expect(validateUpdate({ action: "none" }, text).update).toBeNull();
    expect(validateUpdate({ action: "add", skill: "React", status: "expert", contribution: "built it" }, text).update).toBeNull();
    expect(validateUpdate({ action: "add", skill: "a".repeat(61), status: "verified", contribution: "built" }, "a".repeat(61)).update).toBeNull();
    expect(validateUpdate({ action: "add", skill: "React", status: "verified", contribution: "" }, text).update).toBeNull();
    expect(validateUpdate({ action: "add", skill: "", status: "verified", contribution: "built" }, text).update).toBeNull();
  });

  it("returns a typed error when the LLM is unavailable", async () => {
    expect(await parseUpdate(text, failingLlm)).toMatchObject({ ok: false, error: "llm_unavailable" });
  });
});
