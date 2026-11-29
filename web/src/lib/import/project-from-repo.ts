// Turns a repository found by an import into a profile project, unless the profile already has it.
// Pure module — unit-tested in project-from-repo.test.ts. The project starts unverified: the student confirms
// what they did in it through the skills interview or on My experience.
import type { ProjectInput } from "../profile";
import type { FoundProject } from "./types";

const normalizeUrl = (url: string | null): string | null =>
  url ? url.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\.git$/, "").replace(/\/+$/, "") : null;

/** Null when a project with the same URL or the same name (case-insensitive) already exists. */
export function projectFromRepo(
  found: FoundProject,
  existing: readonly { name: string; url: string | null }[],
): ProjectInput | null {
  const url = normalizeUrl(found.url);
  const name = found.name.trim();
  if (!name) return null;
  const duplicate = existing.some(
    (project) =>
      (url !== null && normalizeUrl(project.url) === url) || project.name.trim().toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) return null;
  return {
    name,
    url: found.isPublic ? url : null,
    isPublic: found.isPublic,
    description: found.description,
    sourceKind: "git",
    verified: false,
  };
}
