// Sends one stored resume to JobBoard over HTTP (the integration a real portal would have to agree to).
// Server-only. The network call is real; the portal is a MOCK, so nothing reaches a real employer.
// A successful send is recorded with its snapshot ("What was sent": CV version, highlighted project) in one transaction.
import { headers } from "next/headers";
import { findApplicationByOffer, recordSent } from "./applications";
import { snapshotFromDraft } from "./application-snapshot";
import { formatDate } from "./format";
import type { SendMode } from "./application-input";
import { mapBoardResponse, mapNetworkError, resumePlainText, type BoardPayload } from "./board-client";
import { getJob } from "./jobs";
import { getProfile } from "./profile";
import { renderResumePdf } from "./resume-pdf";
import { getResume } from "./resumes";

export type SendResult = { ok: true; applicationId: number } | { ok: false; error: string };

const TIMEOUT_MS = 15_000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** DL_BOARD_URL wins; otherwise the origin of the current request; otherwise localhost. */
async function resolveBaseUrl(): Promise<string> {
  const configured = process.env.DL_BOARD_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  try {
    const h = await headers();
    const host = h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") ?? "http";
      return `${proto}://${host}`;
    }
  } catch {
    // headers() is unavailable outside a request scope (e.g. a script) — fall through to the default.
  }
  return "http://localhost:3000";
}

function buildPayload(
  offerId: string,
  mode: SendMode,
  profile: { name: string; email: string },
  pdf: Uint8Array,
  cvText: string,
  coverLetter: string,
  matchScore: number | null,
): BoardPayload {
  return {
    offer_id: offerId,
    candidate: { name: profile.name, email: profile.email },
    cv: { filename: "resume.pdf", mime: "application/pdf", base64: Buffer.from(pdf).toString("base64") },
    cv_text: cvText,
    cover_letter: coverLetter,
    source: "direct-line",
    mode,
    match_score: matchScore,
  };
}

export async function sendApplication(offerId: string, mode: SendMode): Promise<SendResult> {
  const profile = await getProfile();
  if (!profile) return { ok: false, error: "Create your profile before sending an application." };
  if (!EMAIL_RE.test(profile.email.trim())) {
    return { ok: false, error: "Add an e-mail to your profile before sending — JobBoard needs a contact address." };
  }

  // Checked BEFORE the HTTP call, so the portal never receives a duplicate application.
  const existing = await findApplicationByOffer(offerId);
  if (existing) return { ok: false, error: `Already sent on ${formatDate(existing.sentAt)}. Open Applications to see it.` };

  const stored = await getResume(offerId);
  if (!stored) return { ok: false, error: "Generate a resume for this job before sending it." };

  const job = await getJob(offerId, profile);
  if (!job) return { ok: false, error: "This offer is no longer in the JobBoard catalogue." };

  let pdf: Uint8Array;
  try {
    pdf = await renderResumePdf(profile, stored.draft);
  } catch {
    return { ok: false, error: "Could not build the resume PDF. Nothing was sent — try again." };
  }
  const cvText = resumePlainText({
    name: profile.name,
    headline: stored.draft.headline,
    summary: stored.draft.summary,
    projects: stored.draft.projects.map((project) => ({
      name: project.name,
      bullets: project.bullets.map((bullet) => bullet.text),
    })),
    skills: stored.draft.skills.map((skill) => skill.name),
  });
  const payload = buildPayload(offerId, mode, profile, pdf, cvText, stored.draft.coverLetter.text, job.score);

  const baseUrl = await resolveBaseUrl();
  const apiKey = process.env.BOARD_API_KEY;
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/board/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { "X-Board-Key": apiKey } : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    return { ok: false, error: mapNetworkError(error) };
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  const mapped = mapBoardResponse(response.status, body);
  if (!mapped.ok) return mapped;

  try {
    const applicationId = recordSent({
      offerId,
      boardApplicationId: mapped.applicationId,
      mode,
      matchScore: job.score,
      resumeGeneratedAt: stored.createdAt,
      removedClaims: stored.draft.removed.length,
      snapshot: snapshotFromDraft(stored.draft),
    });
    return { ok: true, applicationId };
  } catch {
    // The unique constraint on offer_id fires when two sends race; the first one already recorded it.
    return { ok: false, error: "This application was already recorded. Open Applications to see it." };
  }
}

