"use server";

import { redirect } from "next/navigation";
import { createApplication, offerExists } from "@/lib/board";
import {
  compactErrors,
  type FieldErrors,
  validateCandidate,
  validateCoverLetter,
  validateCv,
} from "@/lib/application-input";

export type ApplyState = { errors: FieldErrors; values: { name: string; email: string; coverLetter: string } };

const field = (formData: FormData, key: string) => {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
};

/** Portal form submit. Stores a SIMULATED application and shows its confirmation page. */
export async function applyAction(offerId: string, _prev: ApplyState, formData: FormData): Promise<ApplyState> {
  const name = field(formData, "name");
  const email = field(formData, "email");
  const coverLetter = field(formData, "coverLetter");
  const cvText = field(formData, "cvText");
  const file = formData.get("cv");
  const cv = file instanceof File && file.size > 0 ? file : null;

  const errors = compactErrors({
    ...validateCandidate(name, email),
    cv: validateCv(cv && { mime: cv.type, size: cv.size }, cvText),
    coverLetter: validateCoverLetter(coverLetter),
    consent: formData.get("consent") ? undefined : "Confirm that you understand this is a demo.",
    offer: offerExists(offerId) ? undefined : "This offer no longer exists.",
  });
  if (Object.keys(errors).length) return { errors, values: { name, email, coverLetter } };

  const id = createApplication({
    offerId,
    name: name.trim(),
    email: email.trim(),
    cv: cv && { filename: cv.name, mime: cv.type, bytes: new Uint8Array(await cv.arrayBuffer()) },
    cvText: cvText.trim() || null,
    coverLetter: coverLetter.trim() || null,
    source: "board-form",
  });
  redirect(`/board/applications/${id}`);
}
