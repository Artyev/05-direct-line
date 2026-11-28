// Formats a skill's source into a short human label for the skills table and the verify panel:
// "Resume", "Local Claude Code session", "GitHub · alex-k/partner-api · ci.yml".
// Pure module (no database, no Next.js) — unit-tested in source-label.test.ts.
import type { SourceKind } from "./matching";

/** The two fields of a profile skill that say where it came from. */
export type SkillSource = { source_kind: SourceKind; source_ref: string | null };

const KIND_LABELS: Record<SourceKind, string> = {
  cv: "Resume",
  git: "Git repository",
  claude_code: "Local Claude Code session",
  codex: "Local Codex session",
  manual: "Added manually",
};

/** Clone URLs pasted by users: the host becomes the prefix, the path stays readable. */
const GIT_HOSTS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /^(?:https?:\/\/)?(?:www\.)?github\.com[/:]/i, label: "GitHub" },
  { pattern: /^(?:https?:\/\/)?(?:www\.)?gitlab\.com[/:]/i, label: "GitLab" },
  { pattern: /^(?:https?:\/\/)?(?:www\.)?bitbucket\.org[/:]/i, label: "Bitbucket" },
];

const SSH_REMOTE = /^git@[\w.-]+:/i;

const stripGitSuffix = (value: string): string => value.replace(/\.git$/i, "");

function withPrefix(prefix: string, rest: string): string {
  const cleaned = stripGitSuffix(rest.trim());
  return cleaned ? `${prefix} · ${cleaned}` : KIND_LABELS.git;
}

/** "github.com/alex-k/partner-api · .github/workflows/ci.yml" → "GitHub · alex-k/partner-api · .github/workflows/ci.yml" */
function gitLabel(ref: string | null): string {
  const trimmed = ref?.trim() ?? "";
  if (!trimmed) return KIND_LABELS.git;
  for (const host of GIT_HOSTS) {
    const match = host.pattern.exec(trimmed);
    if (match) return withPrefix(host.label, trimmed.slice(match[0].length));
  }
  const ssh = SSH_REMOTE.exec(trimmed);
  if (ssh) return withPrefix("Git", trimmed.slice(ssh[0].length));
  // A bare "owner/repo" reference: the demo data and the Git importer both use GitHub.
  return withPrefix("GitHub", trimmed);
}

export function sourceLabel(source: SkillSource): string {
  return source.source_kind === "git" ? gitLabel(source.source_ref) : KIND_LABELS[source.source_kind];
}
