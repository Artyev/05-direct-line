import { afterEach, describe, expect, it, vi } from "vitest";
import { chatJson } from "./llm";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("chatJson time limit", () => {
  it("gives up after one retry when the LLM never answers", async () => {
    vi.stubEnv("PERUN_APP_KEY", "test-key");
    const fetchMock = vi.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await chatJson("system", "user", (value) => value, { timeoutMs: 20 });
    expect(result).toEqual({ ok: false, error: "LLM request timed out." });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
