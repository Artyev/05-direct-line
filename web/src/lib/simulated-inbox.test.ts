import { describe, expect, it } from "vitest";
import { matchEmail } from "./email-match";
import { DIGEST_ADDRESS, simulateInboxWeek, type InboxSimApplication } from "./simulated-inbox";

const apps: InboxSimApplication[] = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  offerId: `offer-${i}`,
  title: `Java Developer ${i}`,
  employer: `Employer${i} s.r.o.`,
  status: "sent",
  matchScore: 85,
  letterLanguage: i % 2 === 0 ? "sk" : "en",
}));

const run = (over: Partial<Parameters<typeof simulateInboxWeek>[0]> = {}) =>
  simulateInboxWeek({ applications: apps, week: 1, pendingApplicationIds: new Set(), inboxHasEmployerEmail: true, now: "2026-11-29T10:00:00Z", ...over });

describe("simulateInboxWeek", () => {
  it("is deterministic", () => {
    expect(run()).toEqual(run());
  });

  it("adds the unrelated digest only in week 1", () => {
    expect(run().some((email) => email.fromAddress === DIGEST_ADDRESS)).toBe(true);
    expect(run({ week: 2 }).some((email) => email.fromAddress === DIGEST_ADDRESS)).toBe(false);
  });

  it("writes Slovak and English emails that the matcher links back to their application", () => {
    const emails = run().filter((email) => email.fromAddress !== DIGEST_ADDRESS);
    expect(emails.length).toBeGreaterThan(3);
    expect(emails.some((email) => /pohovor|Žiaľ/.test(email.body))).toBe(true);
    expect(emails.some((email) => /interview|Unfortunately/.test(email.body))).toBe(true);
    for (const email of emails) {
      const match = matchEmail({ id: 1, ...email }, apps);
      expect(match.confidence).not.toBe("none");
      expect(match.kind).not.toBe("other");
    }
  });

  it("leaves the role out of the first employer email in an empty inbox", () => {
    const [first] = run({ inboxHasEmployerEmail: false });
    expect(matchEmail({ id: 1, ...first }, apps).confidence).toBe("likely");
  });

  it("skips pending and closed applications", () => {
    const closed = apps.map((app) => ({ ...app, status: "rejected" as const }));
    expect(run({ applications: closed }).every((email) => email.fromAddress === DIGEST_ADDRESS)).toBe(true);
    const pending = new Set(apps.map((app) => app.id));
    expect(run({ pendingApplicationIds: pending })).toHaveLength(1);
  });
});
