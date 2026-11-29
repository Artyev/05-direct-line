// Auto mode: which jobs qualify for automatic sending. Pure, so the page (what it shows) and the Server
// Action (what it sends) use the same rule and the action never trusts ids posted by the browser.
export type AutoJob = { id: string; title: string; score: number | null };

export const MAX_AUTO_SENDS = 5;

/** Jobs with a match ≥ threshold and no application yet, best first, at most `limit`. */
export function autoCandidates(jobs: AutoJob[], threshold: number, sentOfferIds: Set<string>, limit = Infinity): AutoJob[] {
  return jobs
    .filter((job) => job.score !== null && job.score >= threshold && !sentOfferIds.has(job.id))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, limit);
}

/** Why auto mode cannot send at all (checked once, before any resume is drafted), or null when it can. */
export function autoSendBlocker(profile: { email: string; skills: { status: string }[] }): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) {
    return "Add an e-mail address in Preferences → About you; employers need it to reply.";
  }
  if (!profile.skills.some((skill) => skill.status === "verified" || skill.status === "partial")) {
    return "Verify at least one skill first; a resume may only contain verified facts.";
  }
  return null;
}
