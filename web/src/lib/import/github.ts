// GitHub repository reader: REST API without auth, raw file download, commits by the author.
// Network I/O only — parsing of the URL is pure and unit-tested in github.test.ts.
import { clipMiddle, type Signal, type SourceDigest } from "./types";
import { isInterestingFile, signalsFromFiles } from "./git-signals";

const TIMEOUT_MS = 15_000;
const MAX_FILES = 12;
const MAX_FILE_BYTES = 50_000;

export type GithubTarget = { owner: string; repo: string };

export type ReaderResult = { ok: true; digest: SourceDigest } | { ok: false; error: string };

/** Accepts https://github.com/o/r, github.com/o/r.git, trailing slash. Rejects other hosts and deeper paths. */
export function parseGithubUrl(input: string): GithubTarget | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withoutScheme = trimmed.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  const match = /^github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i.exec(withoutScheme);
  if (!match) return null;
  const [, owner, repo] = match;
  if (!owner || !repo || owner === "." || repo === ".") return null;
  return { owner, repo };
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "direct-line-hackathon" },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

type TreeEntry = { path: string; type: string };
type CommitEntry = { commit: { message: string; author: { name: string } | null } };

export async function readGithubRepo(url: string, author?: string): Promise<ReaderResult> {
  const target = parseGithubUrl(url);
  if (!target) return { ok: false, error: "Enter a GitHub repository URL such as https://github.com/owner/repo." };
  const { owner, repo } = target;
  const api = `https://api.github.com/repos/${owner}/${repo}`;

  try {
    const info = await fetchWithTimeout(api);
    if (info.status === 404) return { ok: false, error: "Repository not found or private — add it manually." };
    if (info.status === 403) {
      return { ok: false, error: "GitHub rate limit reached, try again in an hour or use the demo repository." };
    }
    if (!info.ok) return { ok: false, error: `GitHub returned HTTP ${info.status}.` };
    const meta = (await info.json()) as { default_branch?: string; description?: string | null };
    const branch = meta.default_branch ?? "main";

    const treeResponse = await fetchWithTimeout(`${api}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
    if (!treeResponse.ok) return { ok: false, error: `Could not read the file tree (HTTP ${treeResponse.status}).` };
    const tree = (await treeResponse.json()) as { tree?: TreeEntry[] };
    const paths = (tree.tree ?? [])
      .filter((entry) => entry.type === "blob" && isInterestingFile(entry.path))
      .slice(0, MAX_FILES)
      .map((entry) => entry.path);

    const files: { path: string; content: string }[] = [];
    for (const path of paths) {
      const raw = await fetchWithTimeout(
        `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${path}`,
      );
      if (!raw.ok) continue;
      const text = await raw.text();
      if (text.length > MAX_FILE_BYTES) continue;
      files.push({ path, content: text });
    }

    const signals: Signal[] = signalsFromFiles(files);

    const commitsUrl = author
      ? `${api}/commits?per_page=30&author=${encodeURIComponent(author)}`
      : `${api}/commits?per_page=30`;
    const commitsResponse = await fetchWithTimeout(commitsUrl);
    const commits: CommitEntry[] = commitsResponse.ok ? ((await commitsResponse.json()) as CommitEntry[]) : [];
    const commitLines = commits
      .map((entry) => entry.commit.message.split("\n")[0]?.trim())
      .filter((line): line is string => Boolean(line));

    if (commitLines.length > 0) {
      signals.push({
        skill: "Git",
        evidence: commitLines[0],
        file: "commits",
        actor: author ? "user" : "unclear",
      });
    }

    const text = clipMiddle(
      [
        `Repository: ${owner}/${repo}${meta.description ? ` — ${meta.description}` : ""}`,
        "",
        "Commits:",
        ...commitLines.map((line) => `- ${line}`),
        "",
        "Files:",
        ...files.map((file) => `--- ${file.path}\n${file.content.slice(0, 1500)}`),
      ].join("\n"),
    );

    return {
      ok: true,
      digest: {
        kind: "git",
        ref: `github.com/${owner}/${repo}`,
        title: `${owner}/${repo}`,
        project: {
          name: repo,
          url: `github.com/${owner}/${repo}`,
          isPublic: true, // the unauthenticated API only reads public repositories
          description: meta.description?.trim() || null,
        },
        signals,
        ownCommits: Boolean(author),
        text,
      },
    };
  } catch {
    return { ok: false, error: "Could not reach GitHub. Check your connection or use the demo repository." };
  }
}

