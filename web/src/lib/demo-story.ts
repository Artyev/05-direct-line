// SIMULATED demo story for the pitch: one click gives the demo candidate three weeks of history, so every slide of
// the deck has something to show (imports waiting for the interview, sent applications with CV versions, employer
// emails matched to them, one email waiting for confirmation, weekly goals). Everything here is synthetic and the UI
// labels it ("Demo data" in the top bar, SIMULATED on emails). No LLM and no network: it must work offline.
//
// History timestamps are moved into the past with plain UPDATEs after the normal write helpers ran, so the rows
// look exactly like the ones the live flows create.
import { createApplication } from "./board";
import { getDb } from "./db";
import { loadDemoProfile } from "./demo-profile";
import { insertGoal } from "./goals";
import { applyEmailToApplication, insertInboxEmail } from "./inbox";
import { searchJobs } from "./jobs";
import { analyzeGaps } from "./gaps";
import { getProfile, listProjects } from "./profile";
import { addProposals, createImport } from "./proposals";
import { recordSent } from "./applications";
import { snapshotFromDraft } from "./application-snapshot";
import { loadBuildContext } from "./resume-build";
import { templateDraft, type ResumeDraft } from "./resume-draft";
import { saveResume } from "./resumes";
import { runDailySearch } from "./daily-search-run";
import { setSetting } from "./settings";
import { proposeGoals, weekStartOf } from "./weekly-goals";

/** How the story plays out per application (index = rank in the demo search). */
type Plot = {
  daysAgo: number;
  /** "What was sent": earlier CV versions led with the course project. */
  highlighted: "Partner API" | "Route planner";
  replies: { kind: "interview" | "rejected" | "offer"; daysAgo: number }[];
};

const PLOTS: Plot[] = [
  { daysAgo: 20, highlighted: "Partner API", replies: [{ kind: "interview", daysAgo: 15 }, { kind: "offer", daysAgo: 6 }] },
  { daysAgo: 18, highlighted: "Route planner", replies: [{ kind: "rejected", daysAgo: 12 }] },
  { daysAgo: 16, highlighted: "Partner API", replies: [{ kind: "interview", daysAgo: 10 }] },
  { daysAgo: 13, highlighted: "Route planner", replies: [{ kind: "rejected", daysAgo: 8 }] },
  { daysAgo: 9, highlighted: "Partner API", replies: [{ kind: "rejected", daysAgo: 4 }] },
  { daysAgo: 4, highlighted: "Partner API", replies: [] },
  { daysAgo: 1, highlighted: "Partner API", replies: [] },
];

/** The last application gets an employer email that does not name the role, so it waits for confirmation. */
const PENDING_INDEX = PLOTS.length - 1;

const DAY = 86_400_000;
const isoDaysAgo = (now: Date, days: number, minutes = 0) =>
  new Date(now.getTime() - days * DAY + minutes * 60_000).toISOString();

const EMAIL_TEXT: Record<"interview" | "rejected" | "offer", { subject: (role: string) => string; body: string }> = {
  interview: {
    subject: (role) => `Interview invitation: ${role}`,
    body: "Thank you for your application. We'd like to invite you to a 45-minute technical interview next week.",
  },
  rejected: {
    subject: (role) => `Your application for ${role}`,
    body: "Thank you for your interest. Unfortunately, we decided to continue with other candidates for this role.",
  },
  offer: {
    subject: (role) => `Offer: ${role}`,
    body: "We enjoyed the interviews and are happy to make you an offer. Please find the details attached.",
  },
};

const mailbox = (employer: string) =>
  `jobs@${employer.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 18) || "employer"}.example`;

/** Import proposals left open on purpose: the skills interview (slide 6) asks about them live. */
function seedImports(now: Date): void {
  const repo = createImport({
    sourceKind: "git",
    sourceRef: "github.com/alex-k/partner-api (demo snapshot)",
    status: "ok",
    skillsFound: 3,
  });
  addProposals(repo, [
    { skill: "JUnit", evidence: "<artifactId>junit-jupiter</artifactId>", actor: "unclear", question: "Which tests did you write with JUnit yourself?" },
    { skill: "Flyway", evidence: "alex-k: Add Flyway migration for catalog", actor: "user", question: "What did your Flyway migration change?" },
    { skill: "GitHub Actions", evidence: "File present: .github/workflows/ci.yml", actor: "unclear", question: "Did you set up the CI workflow yourself?" },
  ]);
  const session = createImport({ sourceKind: "codex", sourceRef: "codex-demo.jsonl", status: "ok", skillsFound: 2 });
  addProposals(session, [
    { skill: "Kubernetes", evidence: "Write k8s/deployment.yaml", actor: "ai", question: "The AI wrote this manifest. What did you do with it yourself?" },
    { skill: "Maven", evidence: "Add a Dockerfile that builds the jar with Maven", actor: "ai", question: "Did you configure the Maven build yourself?" },
  ]);
  getDb().prepare("UPDATE imports SET created_at = ?").run(isoDaysAgo(now, 22));
}

/** Sends one historical application through the normal helpers, then moves its timestamps into the past. */
function seedApplication(offerId: string, title: string, employer: string, score: number | null, draft: ResumeDraft, plot: Plot, now: Date, profile: { name: string; email: string }): number {
  const db = getDb();
  saveResume(offerId, draft);
  const boardId = createApplication({
    offerId,
    name: profile.name,
    email: profile.email,
    cvText: draft.summary,
    coverLetter: draft.coverLetter.text,
    source: "direct-line",
    mode: "review",
    matchScore: score,
  });
  const snapshot = { ...snapshotFromDraft(draft), highlightedProject: plot.highlighted };
  const generatedAt = isoDaysAgo(now, plot.daysAgo, -7);
  const sentAt = isoDaysAgo(now, plot.daysAgo);
  const applicationId = recordSent({
    offerId,
    boardApplicationId: boardId,
    mode: "review",
    matchScore: score,
    resumeGeneratedAt: generatedAt,
    removedClaims: draft.removed.length,
    snapshot,
  });
  db.prepare("UPDATE dl_applications SET sent_at = ?, resume_generated_at = ? WHERE id = ?").run(sentAt, generatedAt, applicationId);
  db.prepare("UPDATE application_events SET at = ? WHERE application_id = ?").run(sentAt, applicationId);
  db.prepare("UPDATE application_snapshots SET created_at = ? WHERE application_id = ?").run(sentAt, applicationId);
  db.prepare("UPDATE resumes SET created_at = ?, updated_at = ? WHERE offer_id = ?").run(generatedAt, generatedAt, offerId);
  db.prepare("UPDATE board_applications SET created_at = ? WHERE id = ?").run(sentAt, boardId);

  for (const reply of plot.replies) {
    const text = EMAIL_TEXT[reply.kind];
    const receivedAt = isoDaysAgo(now, reply.daysAgo);
    const emailId = insertInboxEmail({
      fromName: `${employer} recruiting`,
      fromAddress: mailbox(employer),
      subject: text.subject(title),
      body: `${text.body}\n\n— ${employer}`,
      receivedAt,
    });
    applyEmailToApplication(emailId, applicationId, reply.kind, "Matched by employer and role (SIMULATED demo email)");
    db.prepare("UPDATE application_events SET at = ? WHERE application_id = ? AND at > ?").run(receivedAt, applicationId, receivedAt);
  }
  return applicationId;
}

/** Weekly goals: last week one done and one skipped, this week one already accepted (slide 7). */
async function seedGoals(now: Date): Promise<void> {
  const profile = await getProfile();
  if (!profile) return;
  const search = await searchJobs(profile);
  const gaps = analyzeGaps(search.gapOffers, profile);
  const projects = await listProjects();
  const lastWeek = weekStartOf(new Date(now.getTime() - 7 * DAY));
  const thisWeek = weekStartOf(now);
  const past = proposeGoals(gaps, projects, profile.skills, lastWeek, search.items.length);
  const current = proposeGoals(gaps, projects, profile.skills, thisWeek, search.items.length);
  const at = isoDaysAgo(now, 3);
  for (const goal of past) insertGoal(goal, goal.kind === "build" ? "skipped" : "done", lastWeek, at);
  const extend = current.find((goal) => goal.kind === "extend");
  if (extend) insertGoal(extend, "accepted", thisWeek, at);
}

/** The daily search ran at 20:00 on the last three evenings, so Jobs and /reports show its history. */
function seedSearchRuns(now: Date): void {
  setSetting("search_enabled", "1");
  setSetting("search_time", "20:00");
  for (const daysAgo of [3, 2, 1]) {
    const at = new Date(now);
    at.setDate(at.getDate() - daysAgo);
    at.setHours(20, 0, 0, 0);
    runDailySearch("schedule", at);
  }
}

/**
 * Replaces the current profile with the demo candidate and three weeks of SIMULATED history.
 * Returns how many applications the story contains.
 */
export async function loadDemoStory(now = new Date()): Promise<number> {
  loadDemoProfile();
  seedImports(now);

  const profile = await getProfile();
  if (!profile) throw new Error("Demo profile was not created");
  const search = await searchJobs(profile);
  const offers = search.items.slice(0, PLOTS.length);

  const ids: number[] = [];
  for (const [index, offer] of offers.entries()) {
    const context = await loadBuildContext(offer.id);
    if (!context) continue;
    const drafted = templateDraft(context.facts, context.jobForDraft, context.profile, context.relevantSkillKeys);
    const draft: ResumeDraft = { ...drafted, leftOutProjects: context.leftOutProjects };
    ids.push(seedApplication(offer.id, offer.title, offer.employer ?? "The employer", offer.score, draft, PLOTS[index], now, profile));
  }

  const pendingOffer = offers[PENDING_INDEX];
  if (pendingOffer) {
    insertInboxEmail({
      fromName: `${pendingOffer.employer ?? "Employer"} HR`,
      fromAddress: mailbox(pendingOffer.employer ?? "employer"),
      subject: "Thank you for your application",
      body: "Hello, thanks for applying. We would like to invite you to an interview this week.",
      receivedAt: isoDaysAgo(now, 0, -90),
    });
  }
  insertInboxEmail({
    fromName: "JobBoard",
    fromAddress: "newsletter@jobboard.example",
    subject: "10 new IT jobs in Bratislava this week",
    body: "Your weekly digest of new offers on JobBoard.",
    receivedAt: isoDaysAgo(now, 2),
  });

  setSetting("email_connected", "1");
  setSetting("email_sync_count", "3");
  setSetting("email_synced_at", isoDaysAgo(now, 0, -60));
  await seedGoals(now);
  seedSearchRuns(now);
  return ids.length;
}

