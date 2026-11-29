import { describe, expect, it } from "vitest";
import { classifyKind, matchEmail, normalizeText, planInbox, type InboxState } from "./email-match";

const APPS = [
  { id: 1, title: "Junior Java Developer", employer: "Acme Software s.r.o." },
  { id: 2, title: "Python Data Analyst", employer: "Datalytics a.s." },
  { id: 3, title: "Frontend Developer (React)", employer: "Košická IT spol. s r.o." },
];

const email = (over: Partial<InboxState> = {}): InboxState => ({
  id: 10,
  fromName: "Acme Software Recruiting",
  fromAddress: "jobs@acme-software.example",
  subject: "Interview invitation – Junior Java Developer",
  body: "Hello, thank you for applying for the Junior Java Developer position at Acme Software.",
  applicationId: null,
  dismissed: false,
  ...over,
});

describe("normalizeText", () => {
  it("removes diacritics and punctuation", () => {
    expect(normalizeText("Žiaľ, Košická IT s.r.o.!")).toBe("zial kosicka it s r o");
  });
});

describe("matchEmail", () => {
  it("matches exactly on employer and role words", () => {
    const match = matchEmail(email(), APPS);
    expect(match).toMatchObject({ applicationId: 1, confidence: "exact", kind: "interview", candidateIds: [1] });
    expect(match.reason).toContain("Acme Software");
  });

  it("is diacritics-insensitive for the employer name", () => {
    const match = matchEmail(
      email({
        fromName: "Nábor Kosicka IT",
        fromAddress: "jobs@kosicka-it.example",
        subject: "Pozvánka na pohovor – Frontend Developer (React)",
        body: "Dobrý deň, radi by sme Vás pozvali na pohovor.",
      }),
      APPS,
    );
    expect(match).toMatchObject({ applicationId: 3, confidence: "exact", kind: "interview" });
  });

  it("asks for confirmation when two applications go to the same employer and the role is not named", () => {
    const apps = [...APPS, { id: 4, title: "Java Backend Developer", employer: "Acme Software s.r.o." }];
    const match = matchEmail(email({ subject: "Your application", body: "Thank you for your interest in Acme Software. Unfortunately…" }), apps);
    expect(match.confidence).toBe("likely");
    expect(match.applicationId).toBeNull();
    expect(match.candidateIds.sort()).toEqual([1, 4]);
  });

  it("lets the role decide between two applications to the same employer", () => {
    const apps = [...APPS, { id: 4, title: "QA Tester", employer: "Acme Software s.r.o." }];
    expect(matchEmail(email(), apps)).toMatchObject({ applicationId: 1, confidence: "exact" });
  });

  it("marks a single employer match without a role word as likely", () => {
    const match = matchEmail(email({ subject: "Your application", body: "Thanks for applying to Acme Software." }), APPS);
    expect(match).toMatchObject({ confidence: "likely", applicationId: 1, candidateIds: [1] });
  });

  it("leaves an unrelated email alone", () => {
    const match = matchEmail(
      email({ fromName: "JobBoard digest", fromAddress: "digest@jobboard.example", subject: "12 new IT jobs", body: "Hello" }),
      APPS,
    );
    expect(match).toMatchObject({ confidence: "none", applicationId: null, candidateIds: [] });
  });
});

describe("classifyKind", () => {
  it("detects a Slovak rejection", () => {
    expect(classifyKind("Vaša žiadosť", "Žiaľ, tentoraz sme Vás nevybrali.")).toBe("rejected");
  });

  it("prefers rejection over an offer word", () => {
    expect(classifyKind("Your application", "Unfortunately we cannot offer you the role.")).toBe("rejected");
  });

  it("detects offers and interviews in both languages", () => {
    expect(classifyKind("Job offer", "We are pleased to offer you the position after the interview.")).toBe("offer");
    expect(classifyKind("Ponuka", "Radi by sme Vám ponúkli pozíciu.")).toBe("offer");
    expect(classifyKind("Pozvánka na pohovor", "")).toBe("interview");
    expect(classifyKind("Hello", "Just checking in.")).toBe("other");
  });
});

describe("planInbox", () => {
  it("splits emails into apply / confirm / unrelated", () => {
    const plan = planInbox(
      [
        email({ id: 1 }),
        email({ id: 2, subject: "Your application", body: "Acme Software thanks you." }),
        email({ id: 3, fromName: "Newsletter", fromAddress: "news@example.com", subject: "Hi", body: "News" }),
      ],
      APPS,
    );
    expect(plan.apply.map((entry) => entry.email.id)).toEqual([1]);
    expect(plan.confirm.map((entry) => entry.email.id)).toEqual([2]);
    expect(plan.unrelated.map((entry) => entry.email.id)).toEqual([3]);
  });

  it("never applies the same email twice (idempotent by email id)", () => {
    const duplicate = planInbox([email({ id: 7 }), email({ id: 7 })], APPS);
    expect(duplicate.apply).toHaveLength(1);
    const alreadyApplied = planInbox([email({ id: 7, applicationId: 1 })], APPS);
    expect(alreadyApplied.apply).toHaveLength(0);
    const dismissed = planInbox([email({ id: 8, dismissed: true })], APPS);
    expect(dismissed.apply).toHaveLength(0);
  });
});
