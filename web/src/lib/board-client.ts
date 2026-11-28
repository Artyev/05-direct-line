// Client side of the JobBoard partner API: builds the request body and maps the HTTP answer to a typed result.
// Pure module (no fetch, no database) — the network call lives in send-application.ts; unit-tested here.
import type { SendMode } from "./application-input";

export type BoardPayload = {
  offer_id: string;
  candidate: { name: string; email: string };
  cv: { filename: string; mime: string; base64: string };
  cv_text: string;
  cover_letter: string;
  source: "direct-line";
  mode: SendMode;
  match_score: number | null;
};

export type BoardSuccess = { ok: true; applicationId: number; url: string | null };
export type BoardFailure = { ok: false; error: string };
export type BoardResult = BoardSuccess | BoardFailure;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Flattens `{ fields: { email: "…" } }` into "email: …" so the 422 message names the offending fields. */
function describeFields(body: unknown): string {
  if (!isObject(body) || !isObject(body.fields)) return "";
  const parts = Object.entries(body.fields)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length > 0)
    .map(([field, message]) => `${field}: ${message}`);
  return parts.join("; ");
}

/** Maps the JobBoard API answer to a typed result. Never throws; unknown bodies degrade to a generic message. */
export function mapBoardResponse(status: number, body: unknown): BoardResult {
  if (status === 201) {
    if (isObject(body) && typeof body.id === "number" && Number.isInteger(body.id)) {
      return { ok: true, applicationId: body.id, url: typeof body.url === "string" ? body.url : null };
    }
    return { ok: false, error: "JobBoard accepted the application but returned no id. Try again." };
  }
  if (status === 401) {
    return { ok: false, error: "JobBoard rejected the API key. Check BOARD_API_KEY in .env.local." };
  }
  if (status === 404) {
    return { ok: false, error: "JobBoard does not know this offer — it may have been removed from the portal." };
  }
  if (status === 422) {
    const fields = describeFields(body);
    return {
      ok: false,
      error: fields
        ? `JobBoard rejected the application: ${fields}`
        : "JobBoard rejected the application: some fields are invalid.",
    };
  }
  if (status === 429) {
    return { ok: false, error: "JobBoard is rate-limiting requests. Wait a moment and try again." };
  }
  if (status >= 500) {
    return { ok: false, error: `JobBoard failed with HTTP ${status}. Try again in a minute.` };
  }
  return { ok: false, error: `JobBoard answered with an unexpected HTTP ${status}.` };
}

/** Network-level failures (DNS, refused connection, timeout) mapped to one readable sentence. */
export function mapNetworkError(error: unknown): string {
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return "JobBoard did not answer within 15 seconds. Nothing was sent — try again.";
  }
  return "Could not reach JobBoard. Is the app running and DL_BOARD_URL correct?";
}

/** Plain-text version of the resume, sent alongside the PDF so the portal can index it. */
export function resumePlainText(payload: {
  name: string;
  headline: string;
  summary: string;
  projects: { name: string; bullets: string[] }[];
  skills: string[];
}): string {
  const lines = [payload.name, payload.headline, "", payload.summary, ""];
  for (const project of payload.projects) {
    lines.push(project.name);
    for (const bullet of project.bullets) lines.push(`- ${bullet}`);
    lines.push("");
  }
  if (payload.skills.length > 0) lines.push(`Skills: ${payload.skills.join(", ")}`);
  return lines.join("\n").trim();
}

