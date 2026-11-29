// Server-only LLM client for Perun (OpenAI-compatible chat completions).
// Never import this module from a client component: it reads secrets from process.env.
// All failures are returned as { ok: false, error } — callers never see a thrown exception.
import { extractJson } from "./llm-parse";

export type LlmResult<T> = { ok: true; value: T } | { ok: false; error: string };

type ChatOptions = { timeoutMs?: number };

// Healthy answers take 1–8 s (interview ~1 s, resume ~3 s, imports up to ~8 s). Two tries of 20 s keep the worst
// case near 40 s, so a button never spins for minutes; then the caller shows its fallback or a clear message.
const DEFAULT_TIMEOUT_MS = 20_000;
const RETRY_DELAYS_MS = [1_000];

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Config = { baseUrl: string; key: string; model: string; reasoningEffort: string };

function readConfig(): Config | null {
  const key = process.env.PERUN_APP_KEY?.trim();
  if (!key) return null;
  return {
    baseUrl: (process.env.PERUN_BASE_URL?.trim() || "https://api.telit-hackathon2026.com/v1").replace(/\/$/, ""),
    key,
    model: process.env.PERUN_MODEL?.trim() || "glm-5.3-flash",
    reasoningEffort: process.env.PERUN_REASONING_EFFORT?.trim() || "low",
  };
}

type AttemptOutcome = { ok: true; content: string } | { ok: false; retryable: boolean; error: string };

async function attempt(config: Config, system: string, user: string, timeoutMs: number): Promise<AttemptOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.key}` },
      body: JSON.stringify({
        model: config.model,
        reasoning_effort: config.reasoningEffort,
        temperature: 0.1,
        max_tokens: 4000,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: controller.signal,
    });

    if (response.status === 429 || response.status >= 500) {
      return { ok: false, retryable: true, error: `LLM returned HTTP ${response.status}.` };
    }
    if (!response.ok) {
      return { ok: false, retryable: false, error: `LLM returned HTTP ${response.status}.` };
    }

    const body = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return { ok: false, retryable: true, error: "LLM returned an empty answer." };
    }
    return { ok: true, content };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      retryable: true,
      error: aborted ? "LLM request timed out." : "Could not reach the LLM.",
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Sends one JSON-mode chat request and validates the parsed answer. Retries a transient failure once. */
export async function chatJson<T>(
  system: string,
  user: string,
  validate: (value: unknown) => T | null,
  opts: ChatOptions = {},
): Promise<LlmResult<T>> {
  const config = readConfig();
  if (!config) return { ok: false, error: "LLM is not configured (set PERUN_APP_KEY in web/.env.local)" };

  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let lastError = "LLM request failed.";

  for (let attemptIndex = 0; attemptIndex <= RETRY_DELAYS_MS.length; attemptIndex += 1) {
    const outcome = await attempt(config, system, user, timeoutMs);
    if (outcome.ok) {
      const parsed = extractJson(outcome.content);
      if (parsed !== null) {
        const value = validate(parsed);
        if (value !== null) return { ok: true, value };
      }
      lastError = "LLM returned an answer that did not match the expected shape.";
    } else {
      lastError = outcome.error;
      if (!outcome.retryable) return { ok: false, error: outcome.error };
    }
    const delay = RETRY_DELAYS_MS[attemptIndex];
    if (delay !== undefined) await sleep(delay);
  }

  return { ok: false, error: lastError };
}

