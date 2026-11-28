// Renders a stored resume draft as an A4 PDF (pdf-lib). Server-only: reads the bundled font files.
// Noto Sans is embedded because the standard PDF fonts cannot encode Slovak letters (ľ, č, š, ť…).
// Page 1: name, headline, contact, summary, projects, skills. Page 2: the cover letter.
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ResumeDraft } from "./resume-draft";

/** The parts of the profile the PDF prints. */
export type PdfProfile = { name: string; city: string; email: string };

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const PAGE: [number, number] = [595.28, 841.89];
const MARGIN = 56;
const BODY = 10;
const INK = rgb(0.06, 0.09, 0.16);

/** Greedy word wrap using the font's real glyph widths. */
export function wrapText(text: string, width: (line: string) => number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    let current = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && width(candidate) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function renderResumePdf(profile: PdfProfile, draft: ResumeDraft): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [regularBytes, boldBytes] = await Promise.all([
    readFile(path.join(FONT_DIR, "NotoSans-Regular.ttf")),
    readFile(path.join(FONT_DIR, "NotoSans-Bold.ttf")),
  ]);
  const regular = await pdf.embedFont(regularBytes, { subset: true });
  const bold = await pdf.embedFont(boldBytes, { subset: true });
  const maxWidth = PAGE[0] - MARGIN * 2;

  let page: PDFPage = pdf.addPage(PAGE);
  let y = PAGE[1] - MARGIN;
  const newPage = () => {
    page = pdf.addPage(PAGE);
    y = PAGE[1] - MARGIN;
  };
  const write = (text: string, size: number, font: PDFFont, gapAfter = 0) => {
    const lineHeight = Math.round(size * 1.45);
    for (const line of wrapText(text, (candidate) => font.widthOfTextAtSize(candidate, size), maxWidth)) {
      if (y - lineHeight < MARGIN) newPage();
      page.drawText(line, { x: MARGIN, y: y - size, size, font, color: INK });
      y -= lineHeight;
    }
    y -= gapAfter;
  };

  write(profile.name, 18, bold);
  write(draft.headline, 12, regular);
  const contact = [profile.city, profile.email].filter(Boolean).join(" · ");
  write(contact, BODY, regular, 8);
  write("Professional summary", 11, bold);
  write(draft.summary, BODY, regular, 8);
  if (draft.projects.length > 0) {
    write("Projects", 11, bold);
    for (const project of draft.projects) {
      write(project.url ? `${project.name} — ${project.url}` : project.name, BODY, bold);
      for (const bullet of project.bullets) write(`• ${bullet.text}`, BODY, regular);
    }
    y -= 8;
  }
  // The "partial" marker is a hint for the candidate in the preview, not something to show an employer.
  write("Skills", 11, bold);
  write(draft.skills.map((skill) => skill.name).join(", "), BODY, regular);

  newPage();
  write("Cover letter", 14, bold, 4);
  write(draft.coverLetter.text, BODY, regular);

  return pdf.save();
}
