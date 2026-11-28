// SIMULATED demo sessions: reads data/demo/sessions/*.jsonl through the real parser.
import fs from "node:fs/promises";
import path from "node:path";
import { parseSession, sessionDigest } from "./sessions";
import type { SourceDigest } from "./types";

const DEMO_DIR = path.resolve(process.cwd(), "..", "data", "demo", "sessions");
const FILES = ["claude-code-demo.jsonl", "codex-demo.jsonl"];

export type DemoSessionResult = { ok: true; digests: SourceDigest[] } | { ok: false; error: string };

export async function readDemoSessions(): Promise<DemoSessionResult> {
  const digests: SourceDigest[] = [];
  try {
    for (const name of FILES) {
      const raw = await fs.readFile(path.join(DEMO_DIR, name), "utf8");
      const parsed = parseSession(name, raw);
      if (!parsed.ok) return { ok: false, error: `Demo session ${name}: ${parsed.error}` };
      digests.push(sessionDigest(name, parsed.session));
    }
  } catch {
    return { ok: false, error: "The demo session files are missing from data/demo/sessions." };
  }
  return { ok: true, digests };
}

