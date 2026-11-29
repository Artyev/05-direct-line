// Re-runs the claim check over the resumes of sent applications, against the profile as it is now. Gives the
// Hassle Receipt a measured "unverified claims left" number instead of an assertion. Request-scoped.
import { checkDraft } from "./resume-draft";
import { loadBuildContext } from "./resume-build";
import { getResume } from "./resumes";

export type ClaimRecheck = { checked: number; left: number };

export async function recheckSentResumes(offerIds: string[]): Promise<ClaimRecheck> {
  let checked = 0;
  let left = 0;
  for (const offerId of new Set(offerIds)) {
    const [stored, context] = await Promise.all([getResume(offerId), loadBuildContext(offerId)]);
    if (!stored || !context) continue;
    const result = checkDraft(stored.draft, context.facts, context.jobForDraft, context.profile, context.relevantSkillKeys);
    checked += 1;
    left += result.removed.length;
  }
  return { checked, left };
}
