// Shared types for source readers: a digest is what the extractor sees, a signal is a deterministic finding.
export type Actor = "user" | "ai" | "unclear";

export type SourceKind = "cv" | "git" | "claude_code" | "codex";

export type Signal = { skill: string; evidence: string; file: string; actor: Actor };

/** A project found in a source; private repositories carry no URL (decided rule: never link a private repo). */
export type FoundProject = { name: string; url: string | null; isPublic: boolean; description: string | null };

export type SourceDigest = {
  kind: SourceKind;
  ref: string;
  title: string;
  signals: Signal[];
  /** Git only: the repository itself, so an import also finds the project (pitch slide 6: "projects or tasks"). */
  project?: FoundProject;
  /** Git only: true when the commits in `text` are known to be the person's own (author filter / demo). */
  ownCommits?: boolean;
  /** Compact text sent to the LLM, at most 24 000 characters. */
  text: string;
};

export const MAX_TEXT_CHARS = 24_000;

/** Keeps the beginning and the end of a long text, marking the cut in the middle. */
export function clipMiddle(text: string, limit = MAX_TEXT_CHARS): string {
  if (text.length <= limit) return text;
  const head = Math.floor(limit * 0.65);
  const tail = limit - head - 20;
  return `${text.slice(0, head)}\n… [truncated] …\n${text.slice(text.length - tail)}`;
}

