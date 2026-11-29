// Local Git repository reader: runs `git log` via execFile (no shell) and reads interesting files from disk.
// Only works when Direct Line runs on the user's computer — the UI says so.
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { clipMiddle, type Signal } from "./types";
import { isInterestingFile, signalsFromFiles } from "./git-signals";
import type { ReaderResult } from "./github";

const run = promisify(execFile);

/**
 * Reading arbitrary folders is safe only when the app runs on the user's own computer.
 * Enabled in `next dev`; in a deployed build only when DL_ALLOW_LOCAL_REPO=1 is set.
 */
export function localRepoImportEnabled(): boolean {
  return process.env.NODE_ENV === "development" || process.env.DL_ALLOW_LOCAL_REPO === "1";
}
const MAX_FILES = 12;
const MAX_FILE_BYTES = 50_000;

async function collectFiles(root: string): Promise<{ path: string; content: string }[]> {
  const found: { path: string; content: string }[] = [];
  const walk = async (dir: string, depth: number): Promise<void> => {
    if (found.length >= MAX_FILES || depth > 4) return;
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (found.length >= MAX_FILES) return;
      if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "target") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full, depth + 1);
        continue;
      }
      const relative = path.relative(root, full).replace(/\\/g, "/");
      if (!isInterestingFile(relative)) continue;
      const stat = await fs.stat(full);
      if (stat.size > MAX_FILE_BYTES) continue;
      found.push({ path: relative, content: await fs.readFile(full, "utf8") });
    }
  };
  await walk(root, 0);
  return found;
}

export async function readLocalRepo(inputPath: string): Promise<ReaderResult> {
  const trimmed = inputPath.trim();
  if (!path.isAbsolute(trimmed)) return { ok: false, error: "Enter an absolute path to a folder on this computer." };

  try {
    const stat = await fs.stat(trimmed);
    if (!stat.isDirectory()) return { ok: false, error: "That path is not a folder." };
    await fs.access(path.join(trimmed, ".git"));
  } catch {
    return { ok: false, error: "That folder does not exist or is not a Git repository (no .git folder)." };
  }

  try {
    const { stdout } = await run("git", ["-C", trimmed, "log", "--no-merges", "-n", "60", "--pretty=%h %an: %s"], {
      timeout: 15_000,
      maxBuffer: 1024 * 1024,
    });
    const commitLines = stdout.split("\n").map((line) => line.trim()).filter(Boolean);
    const files = await collectFiles(trimmed);
    const signals: Signal[] = signalsFromFiles(files);
    if (commitLines.length > 0) {
      signals.push({ skill: "Git", evidence: commitLines[0], file: "commits", actor: "unclear" });
    }
    const ref = path.basename(trimmed);
    const text = clipMiddle(
      [
        `Local repository: ${ref}`,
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
        ref,
        title: ref,
        signals,
        ownCommits: false,
        text,
        project: { name: ref, url: null, isPublic: false, description: null },
      },
    };
  } catch {
    return { ok: false, error: "Could not read the repository with git. Is git installed?" };
  }
}

