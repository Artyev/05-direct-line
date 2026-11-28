// GET /api/resume/[offerId]/pdf — downloads the stored resume as an A4 PDF.
// Rendering lives in lib/resume-pdf.ts; this handler only loads the data and maps errors to JSON.
import { getProfile } from "@/lib/profile";
import { renderResumePdf } from "@/lib/resume-pdf";
import { getResume } from "@/lib/resumes";

export async function GET(_req: Request, { params }: RouteContext<"/api/resume/[offerId]/pdf">) {
  const { offerId } = await params;
  const [profile, stored] = await Promise.all([getProfile(), getResume(offerId)]);
  if (!profile || !stored) {
    return Response.json({ error: "No resume for this offer." }, { status: 404 });
  }

  try {
    const bytes = await renderResumePdf(profile, stored.draft);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="resume-${offerId}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({ error: "Could not build the PDF. Try again." }, { status: 500 });
  }
}
