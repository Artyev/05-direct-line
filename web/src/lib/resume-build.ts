// Shared "facts → draft → save" pipeline used by /resume (generate action) and by Auto mode on /applications.
// Server-only: reads the profile, the offer and the projects, then calls the LLM-backed draftResume.
import { getJob } from "./jobs";
import { getProfile, listProjects, type Profile } from "./profile";
import { buildFacts } from "./resume-facts";
import { draftResume, type JobForDraft, type ResumeDraft } from "./resume-draft";
import { saveResume } from "./resumes";

export type BuildContext = {
  profile: Profile;
  jobForDraft: JobForDraft;
  facts: ReturnType<typeof buildFacts>["facts"];
  relevantSkillKeys: string[];
};

/** Loads everything a draft needs; returns null when the profile or the offer is missing. */
export async function loadBuildContext(offerId: string): Promise<BuildContext | null> {
  const profile = await getProfile();
  if (!profile) return null;
  const job = await getJob(offerId, profile);
  if (!job) return null;
  const projects = await listProjects();
  const jobForDraft: JobForDraft = {
    id: job.id,
    title: job.title,
    employer: job.employer,
    sections: job.sections,
    requirements: job.requirements,
  };
  const { facts, relevantSkillKeys } = buildFacts(profile, projects, { requirements: job.requirements });
  return { profile, jobForDraft, facts, relevantSkillKeys };
}

/** Drafts and stores a resume for the offer. Returns null when the context cannot be loaded. */
export async function buildAndSaveResume(offerId: string): Promise<ResumeDraft | null> {
  const context = await loadBuildContext(offerId);
  if (!context) return null;
  const draft = await draftResume(context.facts, context.jobForDraft, context.profile, context.relevantSkillKeys);
  saveResume(offerId, draft);
  return draft;
}

