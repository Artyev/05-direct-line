// Shared "facts → draft → save" pipeline used by /resume (generate action) and by Auto mode on /applications.
// Server-only: reads the profile, the offer and the projects, then calls the LLM-backed draftResume.
import { getJob, marketSkillNames } from "./jobs";
import { getProfile, listProjects, type Profile } from "./profile";
import { buildFacts } from "./resume-facts";
import type { LeftOutProject } from "./resume-relevance";
import { draftResume, type JobForDraft, type ResumeDraft } from "./resume-draft";
import { saveResume } from "./resumes";

export type BuildContext = {
  profile: Profile;
  jobForDraft: JobForDraft;
  facts: ReturnType<typeof buildFacts>["facts"];
  relevantSkillKeys: string[];
  /** Projects that do not relate to this job — listed on the resume page, never given to the LLM. */
  leftOutProjects: LeftOutProject[];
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
    marketSkills: marketSkillNames(),
  };
  const { facts, relevantSkillKeys, leftOutProjects } = buildFacts(profile, projects, {
    requirements: job.requirements,
  });
  return { profile, jobForDraft, facts, relevantSkillKeys, leftOutProjects };
}

/** Drafts and stores a resume for the offer. Returns null when the context cannot be loaded. */
export async function buildAndSaveResume(offerId: string): Promise<ResumeDraft | null> {
  const context = await loadBuildContext(offerId);
  if (!context) return null;
  const drafted = await draftResume(context.facts, context.jobForDraft, context.profile, context.relevantSkillKeys);
  const draft: ResumeDraft = { ...drafted, leftOutProjects: context.leftOutProjects };
  saveResume(offerId, draft);
  return draft;
}

