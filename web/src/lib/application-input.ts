// Application input: type, validation rules and parsing of the JobBoard API body.
// Pure module (no database, no Next.js) so it is shared by the portal form, the API and the tests.

export const CV_MAX_BYTES = 5 * 1024 * 1024;
export const CV_MIMES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export type SendMode = "review" | "auto";

export type ApplicationInput = {
  offerId: string;
  name: string;
  email: string;
  cv?: { filename: string; mime: string; bytes: Uint8Array } | null;
  cvText?: string | null;
  coverLetter?: string | null;
  source: "board-form" | "direct-line";
  mode?: SendMode | null;
  matchScore?: number | null;
};

export type FieldName = "name" | "email" | "cv" | "coverLetter" | "consent" | "offer" | "mode" | "matchScore";
export type FieldErrors = Partial<Record<FieldName, string>>;

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCandidate(name: string, email: string): FieldErrors {
  const errors: FieldErrors = {};
  const trimmed = name.trim();
  if (trimmed.length < 2) errors.name = "Enter your full name.";
  else if (trimmed.length > 120) errors.name = "Name is too long.";
  if (!EMAIL_RE.test(email.trim())) errors.email = "Enter a valid e-mail address.";
  return errors;
}

export function validateCv(cv: { mime: string; size: number } | null, cvText: string | null): string | undefined {
  if (!cv && !cvText?.trim()) return "Attach a CV (PDF or Word) or paste its text.";
  if (cv && !CV_MIMES.includes(cv.mime)) return "CV must be a PDF or Word document.";
  if (cv && cv.size > CV_MAX_BYTES) return "CV must be 5 MB or smaller.";
  if (cvText && cvText.length > 50_000) return "CV text is too long.";
  return undefined;
}

export function validateCoverLetter(text: string | null): string | undefined {
  if (text && text.length > 10_000) return "Cover letter is too long (max 10 000 characters).";
  return undefined;
}

export function validateMatchScore(score: unknown): string | undefined {
  if (score == null) return undefined;
  return Number.isInteger(score) && (score as number) >= 0 && (score as number) <= 100
    ? undefined
    : "match_score must be an integer 0..100";
}

/** Drop undefined entries; empty object means "no errors". */
export function compactErrors(errors: FieldErrors): FieldErrors {
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v)) as FieldErrors;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * Parse and validate the JSON body of POST /api/board/applications.
 * Whether the offer exists is checked by the caller (needs the database).
 */
export function parseApiApplication(body: unknown): ParseResult<ApplicationInput> {
  if (!isObject(body)) return { ok: false, errors: { offer: "Body must be a JSON object." } };

  const candidate = isObject(body.candidate) ? body.candidate : {};
  const name = str(candidate.name);
  const email = str(candidate.email);
  const cvText = str(body.cv_text) || null;
  const coverLetter = str(body.cover_letter) || null;

  let cv: ApplicationInput["cv"] = null;
  if (isObject(body.cv) && typeof body.cv.base64 === "string") {
    const bytes = new Uint8Array(Buffer.from(body.cv.base64, "base64"));
    cv = { filename: str(body.cv.filename) || "cv.pdf", mime: str(body.cv.mime), bytes };
  }

  const errors = compactErrors({
    offer: str(body.offer_id) ? undefined : "offer_id is required.",
    ...validateCandidate(name, email),
    cv: validateCv(cv && { mime: cv.mime, size: cv.bytes.byteLength }, cvText),
    coverLetter: validateCoverLetter(coverLetter),
    mode: body.mode === "review" || body.mode === "auto" ? undefined : 'mode must be "review" or "auto".',
    matchScore: validateMatchScore(body.match_score),
  });
  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    value: {
      offerId: str(body.offer_id),
      name: name.trim(),
      email: email.trim(),
      cv,
      cvText: cvText?.trim() || null,
      coverLetter: coverLetter?.trim() || null,
      source: "direct-line",
      mode: body.mode as SendMode,
      matchScore: (body.match_score as number | undefined) ?? null,
    },
  };
}
