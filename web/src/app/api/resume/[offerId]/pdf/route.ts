// GET /api/resume/[offerId]/pdf — downloads the stored resume as an A4 PDF (pdf-lib + embedded Noto Sans,
// because the standard PDF fonts cannot encode Slovak letters such as ľ, č, š).
// Same content as the preview; the cover letter starts on page 2. 404 JSON when no resume exists.
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { NextResponse } from "next/server";
import { PDFDocument, rgb } from "pdf-lib";
import { getProfile } from "@/lib/profile";
import { getResume } from "@/lib/resumes";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 56;
const FONT_SIZE = 10;

/** Wraps text to the page width using the embedded font's metrics. */
function wrap(text: string, font: { widthOfTextAtSize: (t: string, s: number) => number }, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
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

export async function GET(_request: Request, { params }: RouteContext<"/api/resume/[offerId]/pdf">) {
  const { offerId } = await params;
  const stored = await getResume(offerId);
  if (!stored) {
    return NextResponse.json({ error: "No resume exists for this offer." }, { status: 404 });
  }
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json({ error: "No profile exists." }, { status: 404 });
  }

  try {
    const bytes = await renderPdf(profile, stored.draft);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="direct-line-resume-${offerId}.pdf"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not build the PDF. Try again." }, { status: 500 });
  }
}

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");

async function renderPdf(
  profile: NonNullable<Awaited<ReturnType<typeof getProfile>>>,
  draft: NonNullable<Awaited<ReturnType<typeof getResume>>>["draft"],
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [regularBytes, boldBytes] = await Promise.all([
    readFile(path.join(FONT_DIR, "NotoSans-Regular.ttf")),
    readFile(path.join(FONT_DIR, "NotoSans-Bold.ttf")),
  ]);
  const regular = await pdf.embedFont(regularBytes, { subset: true });
  const bold = await pdf.embedFont(boldBytes, { subset: true });
  const maxWidth = PAGE_WIDTH - MARGIN * 2;

  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN) {
      page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
  };

  const write = (text: string, size: number, useBold: boolean) => {
    const font = useBold ? bold : regular;
    const lineHeight = Math.round(size * 1.45);
    for (const line of wrap(text, font, size, maxWidth)) {
      ensureSpace(lineHeight);
      page.drawText(line, { x: MARGIN, y: y - size, size, font, color: rgb(0.06, 0.09, 0.16) });
      y -= lineHeight;
    }
  };

  write(profile.name, 18, true);
  write(draft.headline, 12, false);
  const contact = [profile.city, profile.email].filter(Boolean).join(" · ");
  if (contact) write(contact, FONT_SIZE, false);
  y -= 6;
  write("Professional summary", 11, true);
  write(draft.summary, FONT_SIZE, false);
  y -= 6;
  write("Projects", 11, true);
  for (const project of draft.projects) {
    write(project.url ? `${project.name} — ${project.url}` : project.name, FONT_SIZE, true);
    for (const bullet of project.bullets) write(`• ${bullet.text}`, FONT_SIZE, false);
  }
  y -= 6;
  write("Skills", 11, true);
  // The "partial" marker is a hint for the candidate in the preview, not something to show an employer.
  write(draft.skills.map((skill) => skill.name).join(", "), FONT_SIZE, false);

  page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  y = PAGE_HEIGHT - MARGIN;
  write("Cover letter", 14, true);
  write(draft.coverLetter.text, FONT_SIZE, false);

  return pdf.save();
}
