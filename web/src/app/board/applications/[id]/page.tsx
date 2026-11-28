import Link from "next/link";
import { notFound } from "next/navigation";
import { getApplication } from "@/lib/board";

export const metadata = { title: "Application received" };

export default async function ApplicationPage({ params }: PageProps<"/board/applications/[id]">) {
  const { id } = await params;
  const app = await getApplication(Number(id));
  if (!app) notFound();

  return (
    <div className="max-w-2xl mx-auto bg-white border border-stone-200 rounded-xl p-6 space-y-5">
      <div className="flex items-center gap-3">
        <span className="inline-grid place-items-center size-10 rounded-full bg-teal-100 text-teal-800 text-xl">✓</span>
        <div>
          <h1 className="text-xl font-semibold">Application received</h1>
          <p className="text-sm text-stone-500">#{app.id} · {new Date(app.created_at).toLocaleString("en-GB")}</p>
        </div>
        <span className="ml-auto text-xs font-semibold tracking-wide rounded bg-amber-100 text-amber-900 px-2 py-1">SIMULATED</span>
      </div>
      <p className="text-sm text-stone-600">
        Stored on JobBoard only — nothing was sent to the employer ({app.employer ?? "unknown"}).
      </p>
      <dl className="text-sm grid grid-cols-[140px_1fr] gap-y-2">
        <dt className="text-stone-500">Position</dt>
        <dd><Link href={`/board/offers/${app.offer_id}`} className="text-teal-700 hover:underline">{app.offer_title}</Link></dd>
        <dt className="text-stone-500">Candidate</dt>
        <dd>{app.candidate_name} · {app.candidate_email}</dd>
        <dt className="text-stone-500">CV</dt>
        <dd>{app.cv_filename ?? (app.has_cv_text ? "pasted as text" : "—")}</dd>
        <dt className="text-stone-500">Cover letter</dt>
        <dd>{app.cover_letter ? `${app.cover_letter.length} characters` : "—"}</dd>
        <dt className="text-stone-500">Sent via</dt>
        <dd>
          {app.source === "direct-line"
            ? `Direct Line (${app.mode === "auto" ? "auto-send" : "approved by candidate"}${app.match_score != null ? `, match ${app.match_score}/100` : ""})`
            : "JobBoard form"}
        </dd>
      </dl>
      <Link href="/board" className="inline-block text-sm text-teal-700 hover:underline">← Back to jobs</Link>
    </div>
  );
}
