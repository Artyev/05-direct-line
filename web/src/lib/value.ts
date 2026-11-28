// Small shared helpers for reading untrusted values (JSON bodies, stored JSON, LLM output, form data).
// Pure module (no database, no Next.js) — unit-tested in value.test.ts.

/** A plain JSON object (not null, not an array). */
export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The value when it is a string, otherwise "". */
export const asText = (value: unknown): string => (typeof value === "string" ? value : "");

/** Collapses every run of whitespace to one space and trims; null/undefined become "". */
export const collapseWhitespace = (value: string | null | undefined): string =>
  (value ?? "").replace(/\s+/g, " ").trim();

/** A text field from a submitted form; files and missing fields become "". */
export const formText = (formData: FormData, key: string): string => asText(formData.get(key));
