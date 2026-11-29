// Unit tests for resume-draft.ts: the claim check removes unverified claims, unknown fact ids and
// hallucinated skills; the skills list is built by code; the template draft never invents a skill.
import { describe, expect, it } from "vitest";
import { CODE_GUIDELINE_IDS } from "./resume-guidelines";
import type { LlmResult } from "./llm";
import type { ReqMatch } from "./matching";
import type { Profile, ProfileSkillRow } from "./profile";
import type { Fact } from "./resume-facts";
import {
  checkDraft,
  stripFactIds,
  draftResume,
  offerLanguage,
  templateDraft,
  type JobForDraft,
  type ResumeDraft,
} from "./resume-draft";

const skill = (overrides: Partial<ProfileSkillRow>): ProfileSkillRow => ({
  id: 1,
  name: "TypeScript",
  key: "typescript",
  status: "verified",
  source_kind: "git",
  source_ref: "github.com/alex-k/partner-api",
  evidence: "typed the API client",
  contribution: null,
  updatedAt: "2026-01-01T00:00:00Z",
  ...overrides,
});

const profile = (skills: ProfileSkillRow[]): Profile => ({
  name: "Alex Kovac",
  email: "alex@example.com",
  city: "Bratislava",
  headline: "Junior backend developer",
  summary: null,
  prefs: {
    families: [],
    cities: [],
    workModes: ["remote", "hybrid", "onsite"],
    minSalaryEur: null,
    juniorOnly: true,
    sendMode: "review",
    autoThreshold: 85,
  },
  skills,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
});

const req = (name: string, requirement: "must" | "nice"): ReqMatch => ({
  requirement: { name, requirement, evidence: "" },
  status: "verified",
});

const job = (sections: Record<string, string> = {}, requirements: ReqMatch[] = []): JobForDraft => ({
  id: "1",
  title: "Backend Developer",
  employer: "Acme",
  sections,
  requirements,
});

const facts: Fact[] = [
  { id: "s:typescript", kind: "skill", text: "TypeScript", skillKey: "typescript", strength: "verified", source: "GitHub · alex-k/partner-api" },
  { id: "s:postgresql", kind: "skill", text: "PostgreSQL", skillKey: "postgresql", strength: "partial", source: "Resume" },
  { id: "p:7", kind: "project", text: "partner-api — Spring Boot service", strength: "verified", source: "Repository · https://github.com/alex-k/partner-api" },
];

const baseDraft = (overrides: Partial<ResumeDraft> = {}): ResumeDraft => ({
  headline: "Junior backend developer",
  summary: "Junior backend developer with TypeScript experience.",
  projects: [
    {
      factId: "p:7",
      name: "partner-api",
      url: "https://github.com/alex-k/partner-api",
      bullets: [{ text: "Built the API client in TypeScript.", factIds: ["s:typescript"] }],
    },
  ],
  skills: [],
  coverLetter: { language: "en", text: "Dear hiring team, I use TypeScript daily." },
  removed: [],
  generator: "ai",
  ...overrides,
});

describe("checkDraft", () => {
  it("removes a sentence that mentions Docker while Docker is no_experience", () => {
    const p = profile([skill({}), skill({ name: "Docker", key: "docker", status: "no_experience" })]);
    const j = job({}, [req("Docker", "must")]);
    const draft = baseDraft({ summary: "I know Docker well. I write TypeScript." });
    const checked = checkDraft(draft, facts, j, p, ["typescript", "postgresql"]);
    expect(checked.summary).toBe("I write TypeScript.");
    expect(checked.removed.some((item) => item.reason.includes("Docker"))).toBe(true);
  });

  it("removes a bullet whose factIds are unknown", () => {
    const p = profile([skill({})]);
    const draft = baseDraft({
      projects: [
        {
          factId: "p:7",
          name: "partner-api",
          url: null,
          bullets: [{ text: "Led a team of five.", factIds: ["s:ghost"] }],
        },
      ],
    });
    const checked = checkDraft(draft, facts, job(), p, ["typescript"]);
    expect(checked.projects).toHaveLength(0);
    expect(checked.removed.some((item) => item.reason === "no source")).toBe(true);
  });

  it("builds the skills list from the relevant facts, not from the LLM", () => {
    const p = profile([skill({}), skill({ name: "PostgreSQL", key: "postgresql", status: "partial" })]);
    const draft = baseDraft({ skills: [{ name: "Kubernetes", factId: "s:kubernetes", partial: false }] });
    const checked = checkDraft(draft, facts, job(), p, ["typescript", "postgresql"]);
    expect(checked.skills).toEqual([
      { name: "TypeScript", factId: "s:typescript", partial: false },
      { name: "PostgreSQL", factId: "s:postgresql", partial: true },
    ]);
  });

  it("removes a private project URL from the text", () => {
    const p = profile([skill({})]);
    const privateFact: Fact = {
      id: "p:9",
      kind: "project",
      text: "secret-repo — internal tool",
      name: "secret-repo",
      url: null,
      strength: "verified",
      source: "Your projects",
    };
    const draft = baseDraft({ summary: "See https://github.com/alex-k/secret-repo for details." });
    const checked = checkDraft(draft, [...facts, privateFact], job(), p, ["typescript"]);
    expect(checked.summary).not.toContain("github.com");
    expect(checked.summary).toContain("See");
  });

  it("keeps the link of a public project", () => {
    const p = profile([skill({})]);
    const publicFact: Fact = {
      id: "p:8",
      kind: "project",
      text: "partner-api — REST API",
      name: "partner-api",
      url: "github.com/alex-k/partner-api",
      strength: "verified",
      source: "Repository · github.com/alex-k/partner-api",
    };
    const draft = baseDraft({ summary: "Code at https://github.com/alex-k/partner-api." });
    const checked = checkDraft(draft, [...facts, publicFact], job(), p, ["typescript"]);
    expect(checked.summary).toContain("github.com/alex-k/partner-api");
  });

  it("lists skills by name, never by contribution text", () => {
    const p = profile([skill({})]);
    const withContribution: Fact = {
      id: "s:sql",
      kind: "skill",
      text: "Ran and debugged queries; the schema was generated by AI",
      skillKey: "sql",
      name: "SQL",
      strength: "partial",
      source: "Local Claude Code session",
    };
    const checked = checkDraft(baseDraft({}), [...facts, withContribution], job(), p, ["sql"]);
    expect(checked.skills).toEqual([{ name: "SQL", factId: "s:sql", partial: true }]);
  });
});

describe("checkDraft with the market vocabulary", () => {
  const market = { ...job(), marketSkills: ["Haskell", "Kubernetes", "Go", "REST API", "TypeScript"] };

  it("removes a skill the job does not mention when the student never confirmed it", () => {
    const draft = baseDraft({ summary: "Expert in Haskell. I write TypeScript.", coverLetter: { language: "en", text: "I deploy to Kubernetes clusters." } });
    const checked = checkDraft(draft, facts, market, profile([skill({})]), ["typescript"]);
    expect(checked.summary).toBe("I write TypeScript.");
    expect(checked.coverLetter.text).toBe("");
    expect(checked.removed.map((item) => item.reason)).toEqual([
      "Haskell is not verified in your profile",
      "Kubernetes is not verified in your profile",
    ]);
  });

  it("keeps ordinary words that look like skill names in another letter case", () => {
    const draft = baseDraft({ summary: "I would love to go further with TypeScript." });
    expect(checkDraft(draft, facts, market, profile([skill({})]), ["typescript"]).summary).toBe(draft.summary);
  });

  it("catches the plural of an unconfirmed skill and checks the headline", () => {
    const draft = baseDraft({ headline: "REST APIs developer", summary: "I build REST APIs. I write TypeScript." });
    const checked = checkDraft(draft, facts, market, profile([skill({})]), ["typescript"]);
    expect(checked.summary).toBe("I write TypeScript.");
    expect(checked.headline).toBe("Junior backend developer");
  });

  it("never reads a confirmed name or a part of it as an unconfirmed market skill", () => {
    const withRest: Fact[] = [...facts, { id: "s:rest-api", kind: "skill", text: "REST API", name: "REST API", skillKey: "rest api", strength: "verified", source: "GitHub" }];
    const m = { ...market, marketSkills: ["API", "Security", "Kubernetes"] };
    const draft = baseDraft({ summary: "I built a REST API in TypeScript. The API validates requests. Security matters to me." });
    expect(checkDraft(draft, withRest, m, profile([skill({})]), ["typescript"]).summary).toBe(draft.summary);
  });

  it("does not treat the job's own title or employer as a claim", () => {
    const devops = { ...market, title: "DevOps Engineer", employer: "Kubernetes Corp", marketSkills: ["DevOps", "Kubernetes"] };
    const draft = baseDraft({ coverLetter: { language: "en", text: "Dear hiring team at Kubernetes Corp, I am applying for the DevOps Engineer position." } });
    expect(checkDraft(draft, facts, devops, profile([skill({})]), ["typescript"]).coverLetter.text).toBe(draft.coverLetter.text);
  });

  it("removes a number of years no fact states, keeps one that a fact states", () => {
    const withYears: Fact[] = [...facts, { id: "c:1", kind: "contribution", text: "Used Linux daily for 3 years", strength: "verified", source: "Resume" }];
    const draft = baseDraft({ summary: "I have 10 years of TypeScript experience. I used Linux for 3 years." });
    const checked = checkDraft(draft, withYears, market, profile([skill({})]), ["typescript"]);
    expect(checked.summary).toBe("I used Linux for 3 years.");
    expect(checked.removed[0].reason).toBe('"10 years" is not stated in your facts');
  });
});

describe("templateDraft", () => {
  it("contains no unverified skill", () => {
    const p = profile([skill({}), skill({ name: "Docker", key: "docker", status: "no_experience" })]);
    const draft = templateDraft(facts, job({}, [req("Docker", "must")]), p, ["typescript", "postgresql"]);
    const text = `${draft.summary} ${draft.coverLetter.text} ${draft.projects.flatMap((proj) => proj.bullets.map((b) => b.text)).join(" ")}`;
    expect(text.toLowerCase()).not.toContain("docker");
    expect(draft.generator).toBe("template");
    expect(draft.guidelines).toEqual(CODE_GUIDELINE_IDS);
  });
});

describe("draftResume with an injected LLM", () => {
  it("removes a hallucinated Kubernetes bullet", async () => {
    const p = profile([skill({})]);
    const fakeLlm = async (): Promise<LlmResult<unknown>> => ({
      ok: true,
      value: {
        headline: "Junior backend developer",
        summary: "TypeScript developer.",
        projects: [
          {
            factId: "p:7",
            bullets: [
              { text: "Deployed Kubernetes clusters.", factIds: ["s:typescript"] },
              { text: "Built the API client in TypeScript.", factIds: ["s:typescript"] },
            ],
          },
        ],
        coverLetter: "Dear hiring team, I know Kubernetes.",
      },
    });
    const draft = await draftResume(facts, job({}, [req("Kubernetes", "nice")]), p, ["typescript"], fakeLlm);
    const bullets = draft.projects.flatMap((proj) => proj.bullets.map((b) => b.text));
    expect(bullets).toEqual(["Built the API client in TypeScript."]);
    expect(draft.removed.some((item) => item.reason.includes("Kubernetes"))).toBe(true);
    expect(draft.coverLetter.text).not.toContain("Kubernetes");
  });

  it("sends the cited guidelines to the model and keeps the ids it reports", async () => {
    const p = profile([skill({})]);
    let system = "";
    const fakeLlm = async (prompt: string): Promise<LlmResult<unknown>> => {
      system = prompt;
      return {
        ok: true,
        value: {
          headline: "Junior backend developer",
          summary: "TypeScript developer.",
          projects: [],
          coverLetter: "Dear hiring team.",
          guidelines: ["mit-par", "invented-rule"],
        },
      };
    };
    const draft = await draftResume(facts, job(), p, ["typescript"], fakeLlm);
    expect(system).toContain("[harvard-keywords] (Harvard)");
    expect(draft.guidelines).toEqual([...CODE_GUIDELINE_IDS, "mit-par"]);
  });

  it("falls back to the template draft when the LLM fails", async () => {
    const p = profile([skill({})]);
    const failing = async (): Promise<LlmResult<unknown>> => ({ ok: false, error: "boom" });
    const draft = await draftResume(facts, job(), p, ["typescript"], failing);
    expect(draft.generator).toBe("template");
  });
});

describe("offerLanguage", () => {
  it("detects Slovak from diacritics", () => {
    expect(offerLanguage(job({ description: "Hľadáme vývojára so skúsenosťami s Javou." }))).toBe("sk");
  });

  it("detects English", () => {
    expect(offerLanguage(job({ description: "We are looking for a backend developer with Java." }))).toBe("en");
  });
});

describe("stripFactIds", () => {
  it("removes fact ids the LLM copied into the text", () => {
    expect(stripFactIds("Junior Java developer (i:headline) using Spring Boot (s:spring boot) and SQL (s:postgresql, s:sql).")).toBe(
      "Junior Java developer using Spring Boot and SQL.",
    );
  });

  it("keeps ordinary parentheses", () => {
    expect(stripFactIds("REST API (Java 17) with validation")).toBe("REST API (Java 17) with validation");
  });
});
