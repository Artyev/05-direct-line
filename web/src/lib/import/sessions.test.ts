// Tests for the Claude Code / Codex JSONL parser and the session → digest bridge.
// The fixtures are the committed SIMULATED demo sessions in data/demo/sessions/.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSession, sessionDigest } from "./sessions";

const fixture = (name: string): string =>
  readFileSync(new URL(`../../../../data/demo/sessions/${name}`, import.meta.url), "utf8");

describe("parseSession", () => {
  it("parses the Claude Code demo file", () => {
    const result = parseSession("claude-code-demo.jsonl", fixture("claude-code-demo.jsonl"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.session.format).toBe("claude_code");
    expect(result.session.userTurns.length).toBeGreaterThan(0);
    expect(result.session.text).toContain("USER:");
  });

  it("parses the Codex demo file and finds the Dockerfile write", () => {
    const result = parseSession("codex-demo.jsonl", fixture("codex-demo.jsonl"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.session.format).toBe("codex");
    const digest = sessionDigest("codex-demo.jsonl", result.session);
    expect(digest.kind).toBe("codex");
    const docker = digest.signals.find((signal) => signal.skill === "Docker");
    expect(docker?.actor).toBe("ai");
  });

  it("tolerates broken lines and ignores unknown line types", () => {
    const jsonl = [
      '{"type":"summary","summary":"Add a Dockerfile"}',
      '{"type":"user","message":{"role":"user","content":"Please add a Dockerfile"}}',
      "{ this is not json",
      '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Write","input":{"file_path":"Dockerfile"}}]}}',
    ].join("\n");
    const result = parseSession("broken.jsonl", jsonl);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.session.userTurns).toEqual(["Please add a Dockerfile"]);
    expect(result.session.aiActions).toEqual([{ tool: "Write", target: "Dockerfile" }]);
  });

  it("rejects a file that is neither format", () => {
    const result = parseSession("notes.jsonl", '{"hello":"world"}\n{"foo":1}');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("No conversation found in this file");
  });
});
