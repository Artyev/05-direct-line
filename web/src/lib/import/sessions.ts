// Claude Code / Codex session transcripts: a tolerant JSONL parser and the digest builder.
// Pure module (no database, no network, no Next.js) — unit-tested in sessions.test.ts.
// Session files are untrusted input: broken lines are skipped, unknown line types ignored,
// and nothing in here throws. The compact transcript is the only thing sent to the LLM.
import { signalsFromFiles } from "./git-signals";
import type { Signal, SourceDigest } from "./types";

export type SessionFormat = "claude_code" | "codex";

/** One tool call the AI made: the tool name and what it touched (a file path or a shell command). */
export type AiAction = { tool: string; target: string };

export type ParsedSession = {
  format: SessionFormat;
  title: string;
  userTurns: string[];
  aiActions: AiAction[];
  /** Compact transcript: "USER: …" and "AI did: Write src/Dockerfile" lines, ≤ 24k chars. */
  text: string;
};

export type ParseSessionResult = { ok: true; session: ParsedSession } | { ok: false; error: string };

const MAX_TEXT_CHARS = 24_000;
const MAX_TURN_CHARS = 2_000;
const MAX_TARGET_CHARS = 240;
const MAX_TITLE_CHARS = 90;
const NO_CONVERSATION = "No conversation found in this file";

type JsonObject = Record<string, unknown>;

const asObject = (value: unknown): JsonObject | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as JsonObject) : null;

const asString = (value: unknown): string => (typeof value === "string" ? value : "");

/** Tool arguments arrive as a string, an object, or (Codex shell) an argv array. */
const asText = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string").join(" ");
  return "";
};

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/** Keeps the beginning and the end of a long transcript — the middle is the least informative part. */
function clipMiddle(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = Math.floor(max * 0.6);
  const tail = max - head - 3;
  return `${text.slice(0, head)}\n…\n${text.slice(-tail)}`;
}

const PATCH_FILE_LINE = /^\*\*\* (?:Add|Update|Delete) File: (.+)$/;
const PATCH_MOVE_LINE = /^\*\*\* Move to: (.+)$/;

/** apply_patch bodies name their files on "*** Add File: …" lines. */
function patchFiles(text: string): string[] {
  const files: string[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    const match = PATCH_FILE_LINE.exec(trimmed) ?? PATCH_MOVE_LINE.exec(trimmed);
    if (match) files.push(match[1].trim());
  }
  return files;
}

function parseArguments(raw: unknown): JsonObject | null {
  if (typeof raw === "string") {
    try {
      return asObject(JSON.parse(raw));
    } catch {
      return null;
    }
  }
  return asObject(raw);
}

const TARGET_KEYS = ["file_path", "path", "file", "notebook_path", "command", "cmd", "query", "input", "patch"] as const;

/** What a tool call touched: the patched file paths, a file path, or the command itself. */
function actionTarget(raw: unknown): string {
  const args = parseArguments(raw);
  const candidates: unknown[] = args ? TARGET_KEYS.map((key) => args[key]) : [];
  if (typeof raw === "string") candidates.push(raw);

  for (const candidate of candidates) {
    const text = asText(candidate).trim();
    if (!text) continue;
    const files = patchFiles(text);
    if (files.length > 0) return files.join(", ");
    return clip(text.replace(/\s+/g, " "), MAX_TARGET_CHARS);
  }
  return "";
}

const CLAUDE_WRITE_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);

function claudeUserText(message: JsonObject): string {
  const content = message.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((item) => {
      const block = asObject(item);
      return block && block.type === "text" ? asString(block.text) : "";
    })
    .filter(Boolean)
    .join("\n");
}

function claudeAction(block: JsonObject): AiAction | null {
  const tool = asString(block.name);
  const input = asObject(block.input);
  if (!tool || !input) return null;
  if (CLAUDE_WRITE_TOOLS.has(tool)) {
    const target = asString(input.file_path) || asString(input.notebook_path) || asString(input.path);
    return target ? { tool, target: clip(target, MAX_TARGET_CHARS) } : null;
  }
  if (tool === "Bash") {
    const target = asString(input.command);
    return target ? { tool, target: clip(target.replace(/\s+/g, " "), MAX_TARGET_CHARS) } : null;
  }
  return null;
}

function codexMessage(payload: JsonObject): { role: string; text: string } | null {
  if (payload.type !== "message") return null;
  const content = Array.isArray(payload.content) ? payload.content : [];
  const text = content
    .map((item) => {
      const block = asObject(item);
      if (!block) return "";
      const type = asString(block.type);
      return type === "input_text" || type === "output_text" ? asString(block.text) : "";
    })
    .filter(Boolean)
    .join("\n");
  return text ? { role: asString(payload.role), text } : null;
}

function codexAction(payload: JsonObject): AiAction | null {
  const type = asString(payload.type);
  if (type !== "function_call" && type !== "custom_tool_call") return null;
  const tool = asString(payload.name) || type;
  const target = actionTarget(payload.arguments ?? payload.input);
  return target ? { tool, target } : null;
}

type TranscriptEvent = { kind: "user"; text: string } | { kind: "ai"; action: AiAction };

function detectFormat(objects: JsonObject[]): SessionFormat | null {
  for (const object of objects) {
    if (object.type === "response_item" && asObject(object.payload)) return "codex";
    if ((object.type === "user" || object.type === "assistant") && asObject(object.message)) return "claude_code";
  }
  return null;
}

function buildTranscript(events: TranscriptEvent[]): string {
  const lines = events.map((event) =>
    event.kind === "user"
      ? `USER: ${clip(event.text, MAX_TURN_CHARS)}`
      : `AI did: ${event.action.tool} ${event.action.target}`,
  );
  return clipMiddle(lines.join("\n"), MAX_TEXT_CHARS);
}

function sessionTitle(fileName: string, userTurns: string[]): string {
  const firstLine = userTurns[0]?.split("\n")[0]?.trim() ?? "";
  if (firstLine) return clip(firstLine, MAX_TITLE_CHARS);
  return fileName.replace(/\.jsonl$/i, "") || "Session";
}

/** Parses one `.jsonl` file; the format is auto-detected from the first recognised line. */
export function parseSession(fileName: string, jsonl: string): ParseSessionResult {
  const objects: JsonObject[] = [];
  for (const line of jsonl.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = asObject(JSON.parse(trimmed));
      if (parsed) objects.push(parsed);
    } catch {
      // A crashed session still holds usable turns: broken lines are skipped, not fatal.
    }
  }

  const format = detectFormat(objects);
  if (!format) return { ok: false, error: NO_CONVERSATION };

  const events: TranscriptEvent[] = [];
  for (const object of objects) {
    if (format === "claude_code") {
      const message = asObject(object.message);
      if (!message) continue;
      if (object.type === "user") {
        const text = claudeUserText(message).trim();
        if (text) events.push({ kind: "user", text });
      } else if (object.type === "assistant") {
        const content = Array.isArray(message.content) ? message.content : [];
        for (const item of content) {
          const block = asObject(item);
          if (!block || block.type !== "tool_use") continue;
          const action = claudeAction(block);
          if (action) events.push({ kind: "ai", action });
        }
      }
    } else {
      const payload = asObject(object.payload);
      if (!payload) continue;
      const message = codexMessage(payload);
      if (message) {
        if (message.role === "user") events.push({ kind: "user", text: message.text.trim() });
        continue;
      }
      const action = codexAction(payload);
      if (action) events.push({ kind: "ai", action });
    }
  }

  const userTurns = events.flatMap((event) => (event.kind === "user" ? [event.text] : []));
  const aiActions = events.flatMap((event) => (event.kind === "ai" ? [event.action] : []));
  if (userTurns.length === 0 && aiActions.length === 0) return { ok: false, error: NO_CONVERSATION };

  return {
    ok: true,
    session: {
      format,
      title: sessionTitle(fileName, userTurns),
      userTurns,
      aiActions,
      text: buildTranscript(events),
    },
  };
}

const TOKEN_SPLIT = /[\s"'`;,()<>|&]+/;
const WORD_PATH = /^[\w.@+-]+(?:\/[\w.@+-]+)*$/;

/** File-looking tokens inside a shell command ("cat > Dockerfile" → "Dockerfile"). */
function candidatePaths(target: string): string[] {
  const paths = new Set<string>();
  for (const raw of target.split(TOKEN_SPLIT)) {
    const token = raw.replace(/^\.\//, "").trim();
    if (!token || token.length > 260 || !WORD_PATH.test(token)) continue;
    paths.add(token);
  }
  return [...paths];
}

function actionFiles(action: AiAction): { path: string; content: string }[] {
  const files: { path: string; content: string }[] = [];
  for (const path of [action.target, ...candidatePaths(action.target)]) {
    files.push({ path, content: action.target });
    const base = path.split("/").pop();
    if (base && base !== path) files.push({ path: base, content: action.target });
  }
  return files;
}

/**
 * Turns a parsed session into a digest. Files the AI wrote are matched by name against the same
 * rules as a repository import, but every signal is marked actor "ai": the AI touching a Dockerfile
 * says nothing about whether the person can explain Docker in an interview.
 */
export function sessionDigest(fileName: string, session: ParsedSession): SourceDigest {
  const files = session.aiActions.flatMap(actionFiles);
  const seen = new Set<string>();
  const signals: Signal[] = [];
  for (const signal of signalsFromFiles(files)) {
    const key = signal.skill.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    signals.push({ ...signal, actor: "ai" });
  }
  return { kind: session.format, ref: fileName, title: session.title, signals, text: session.text };
}
