// JobBoard partner API — MOCK of the integration a real job portal would have to agree to.
// Direct Line sends an approved (or auto-sent) application here instead of filling the portal's form.
// Applications are SIMULATED: stored locally, never forwarded to an employer.
//
// POST /api/board/applications
//   headers: Content-Type: application/json, X-Board-Key: <BOARD_API_KEY> (checked only if the env var is set)
//   body:    { offer_id, candidate: { name, email }, cv?: { filename, mime, base64 }, cv_text?, cover_letter?,
//              mode: "review" | "auto", match_score?: 0..100 }
//   201 { id, status: "received", simulated: true, url } · 400 bad JSON · 401 bad key · 404 unknown offer
//   422 { error: "validation", fields }
// GET  /api/board/applications?offer_id=...   received applications (without CV bytes)
import { createApplication, listApplications, offerExists } from "@/lib/board";
import { parseApiApplication } from "@/lib/application-input";

function isUnauthorized(req: Request): boolean {
  const key = process.env.BOARD_API_KEY;
  return Boolean(key) && req.headers.get("x-board-key") !== key;
}

export async function GET(req: Request) {
  if (isUnauthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const offerId = new URL(req.url).searchParams.get("offer_id") ?? undefined;
  return Response.json({ simulated: true, applications: listApplications(offerId) });
}

export async function POST(req: Request) {
  if (isUnauthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }

  const parsed = parseApiApplication(body);
  if (!parsed.ok) return Response.json({ error: "validation", fields: parsed.errors }, { status: 422 });
  if (!offerExists(parsed.value.offerId)) return Response.json({ error: "offer not found" }, { status: 404 });

  const id = createApplication(parsed.value);
  return Response.json({ id, status: "received", simulated: true, url: `/board/applications/${id}` }, { status: 201 });
}
