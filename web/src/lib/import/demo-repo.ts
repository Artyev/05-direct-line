// SIMULATED demo repository: reads data/demo/partner-api as if it were a GitHub snapshot.
// Uses the same signalsFromFiles + commit-text path as the real readers.
import fs from "node:fs/promises";
import path from "node:path";
import { clipMiddle, type Signal } from "./types";
import { isInterestingFile, signalsFromFiles } from "./git-signals";
import type { ReaderResult } from "./github";

const DEMO_DIR = path.resolve(process.cwd(), "..", "data", "demo", "partner-api");
const DEMO_REF = "github.com/alex-k/partner-api (demo snapshot)";

async function collectFiles(root: string): Promise<{ path: string; content: string }[]> {
  const found: { path: string; content: string }[] = [];
  const walk = async (dir: string): Promise<void> => {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
        continue;
      }
      const relative = path.relative(root, full).replace(/\\/g, "/");
      if (!isInterestingFile(relative)) continue;
      found.push({ path: relative, content: await fs.readFile(full, "utf8") });
    }
  };
  await walk(root);
  return found;
}

export async function readDemoRepo(): Promise<ReaderResult> {
  try {
    const files = await collectFiles(DEMO_DIR);
    const commitsRaw = await fs.readFile(path.join(DEMO_DIR, "commits.txt"), "utf8");
    const commitLines = commitsRaw.split("\n").map((line) => line.trim()).filter(Boolean);
    const signals: Signal[] = signalsFromFiles(files);
    if (commitLines.length > 0) {
      signals.push({ skill: "Git", evidence: commitLines[0], file: "commits", actor: "user" });
    }
    const text = clipMiddle(
      [
        "SIMULATED demo repository snapshot (no real employer data).",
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
        ref: DEMO_REF,
        title: "alex-k/partner-api (demo)",
        signals,
        ownCommits: true,
        text,
        project: {
          name: "partner-api",
          url: "github.com/alex-k/partner-api",
          isPublic: true,
          description: "REST API for a partner catalog (SIMULATED demo snapshot)",
        },
      },
    };
  } catch {
    return { ok: false, error: "The demo repository files are missing from data/demo/partner-api." };
  }
}

