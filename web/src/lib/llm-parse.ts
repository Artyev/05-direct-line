// Pure helpers for talking to the LLM: tolerant JSON extraction and verbatim-quote checking.
// No network, no Next.js — unit-tested in llm-parse.test.ts.

/** Removes ```json fences and any prose around the first JSON object/array. Returns null when nothing parses. */
export function extractJson(text: string): unknown | null {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed) return null;

  const candidates: string[] = [];
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced) candidates.push(fenced[1].trim());
  candidates.push(trimmed);

  const firstBrace = trimmed.indexOf("{");
  const firstBracket = trimmed.indexOf("[");
  const start = [firstBrace, firstBracket].filter((i) => i >= 0).sort((a, b) => a - b)[0];
  if (start !== undefined) {
    const opener = trimmed[start];
    const closer = opener === "{" ? "}" : "]";
    const end = trimmed.lastIndexOf(closer);
    if (end > start) candidates.push(trimmed.slice(start, end + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

const normalize = (value: string): string => value.toLowerCase().replace(/\s+/g, " ").trim();

/** True when `quote` (≥ 4 chars) appears in `source`, ignoring case and whitespace differences. */
export function quoteOccurs(quote: string, source: string): boolean {
  if (typeof quote !== "string" || typeof source !== "string") return false;
  const q = normalize(quote);
  if (q.length < 4) return false;
  return normalize(source).includes(q);
}

