// A random key created once per server process. The daily search scheduler sends it to /api/internal/daily-run so
// that only this process can trigger a scheduled run (with Auto mode sending) — the route refuses everyone else.
import { randomUUID } from "node:crypto";

const state = globalThis as typeof globalThis & { __jobmaxxerInternalKey?: string };

export const INTERNAL_KEY_HEADER = "x-jobmaxxer-internal";

export function internalKey(): string {
  state.__jobmaxxerInternalKey ??= randomUUID();
  return state.__jobmaxxerInternalKey;
}

/** True only for the key this process created (constant-length compare is not needed: the key is random per run). */
export function isInternalKey(value: string | null): boolean {
  return Boolean(value) && value === state.__jobmaxxerInternalKey;
}
