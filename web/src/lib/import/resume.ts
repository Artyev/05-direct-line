// CV PDF reader: extracts text with unpdf. The user's own CV is taken as true (actor "user"),
// but its facts still arrive as proposals that the user confirms.
import { extractText, getDocumentProxy } from "unpdf";
import { clipMiddle, type SourceDigest } from "./types";

const MAX_BYTES = 5 * 1024 * 1024;
const MIN_TEXT_CHARS = 200;

export type ResumeResult = { ok: true; digest: SourceDigest } | { ok: false; error: string };

export async function readResumePdf(file: File): Promise<ResumeResult> {
  if (file.type !== "application/pdf") return { ok: false, error: "Upload a PDF file." };
  if (file.size > MAX_BYTES) return { ok: false, error: "The PDF is larger than 5 MB." };

  try {
    const buffer = new Uint8Array(await file.arrayBuffer());
    const pdf = await getDocumentProxy(buffer);
    const { text } = await extractText(pdf, { mergePages: true });
    const joined = Array.isArray(text) ? text.join("\n") : text;
    const cleaned = joined.replace(/\s+\n/g, "\n").trim();
    if (cleaned.length < MIN_TEXT_CHARS) {
      return {
        ok: false,
        error: "Could not read text from this PDF (scanned image?) — add your skills manually",
      };
    }
    return {
      ok: true,
      digest: {
        kind: "cv",
        ref: file.name,
        title: file.name,
        signals: [],
        text: clipMiddle(cleaned),
      },
    };
  } catch {
    return { ok: false, error: "Could not read this PDF — add your skills manually." };
  }
}

