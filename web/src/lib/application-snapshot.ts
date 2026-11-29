// "What was sent" — the snapshot of a resume at the moment it was sent (pitch slide 8).
// Pure module (no database) — unit-tested in application-snapshot.test.ts. Storage: lib/snapshots.ts.
//
// CV version: the app keeps one profile, so the version is a simple per-profile counter —
// the number of snapshots stored so far + 1 (the 3rd application sent is "CV v3"). A profile reset clears it.
import type { ResumeDraft } from "./resume-draft";

export type SnapshotFields = {
  headline: string;
  /** The first project of the draft — the one the resume leads with; null when the draft has none. */
  highlightedProject: string | null;
  skills: string[];
  letterLanguage: "sk" | "en" | null;
};

export type ApplicationSnapshot = SnapshotFields & { applicationId: number; cvVersion: number; createdAt: string };

export function snapshotFromDraft(draft: Pick<ResumeDraft, "headline" | "projects" | "skills" | "coverLetter">): SnapshotFields {
  const first = draft.projects[0]?.name.trim();
  return {
    headline: draft.headline.trim(),
    highlightedProject: first ? first : null,
    skills: draft.skills.map((skill) => skill.name.trim()).filter(Boolean),
    letterLanguage: draft.coverLetter.language === "sk" || draft.coverLetter.language === "en" ? draft.coverLetter.language : null,
  };
}

/** Next CV version for a profile that already has `storedSnapshots` snapshots. */
export function nextCvVersion(storedSnapshots: number): number {
  return Math.max(0, Math.floor(storedSnapshots)) + 1;
}

/** Stored skills_json is trusted but never assumed: anything that is not a string array becomes []. */
export function parseSkillsJson(json: string): string[] {
  try {
    const raw: unknown = JSON.parse(json);
    return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export const asLetterLanguage = (value: string | null): "sk" | "en" | null =>
  value === "sk" || value === "en" ? value : null;

/** One-line summary for the history panel: "CV v3 · highlighted Partner API · skills Java, SQL +2". */
export function describeSnapshot(snapshot: Pick<ApplicationSnapshot, "cvVersion" | "highlightedProject" | "skills">, maxSkills = 4): string {
  const parts = [`CV v${snapshot.cvVersion}`];
  parts.push(snapshot.highlightedProject ? `highlighted ${snapshot.highlightedProject}` : "no highlighted project");
  if (snapshot.skills.length > 0) {
    const shown = snapshot.skills.slice(0, maxSkills).join(", ");
    const rest = snapshot.skills.length - maxSkills;
    parts.push(`skills ${shown}${rest > 0 ? ` +${rest}` : ""}`);
  }
  return parts.join(" · ");
}
