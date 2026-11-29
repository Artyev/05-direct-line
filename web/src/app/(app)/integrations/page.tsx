// Sources (formerly Integrations): past imports (source, date, skills found, status) and links to the three import pages.
import { formatDateTime } from "@/lib/format";
import { connection } from "next/server";
import { listImports } from "@/lib/proposals";
import { sourceLabel } from "@/lib/source-label";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

const IMPORT_LINKS = [
  { href: "/onboarding/import/git?from=app", title: "Git repository", description: "GitHub URL or a local folder." },
  { href: "/onboarding/import/sessions?from=app", title: "AI coding sessions", description: "Claude Code or Codex .jsonl files." },
  { href: "/onboarding/import/resume?from=app", title: "Resume PDF", description: "Extract the skills you already list." },
];

export default async function IntegrationsPage() {
  await connection();
  const imports = await listImports();

  return (
    <div>
      <PageHeader
        title="Sources"
        subtitle="Where your evidence comes from. Every import is stored with its source and date."
      />

      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {IMPORT_LINKS.map((link) => (
          <Card key={link.href}>
            <h2 className="text-sm font-semibold text-slate-900">{link.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{link.description}</p>
            <LinkButton href={link.href} variant="secondary" className="mt-4">
              Import
            </LinkButton>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 text-lg font-semibold text-slate-900">Past imports</h2>
      {imports.length === 0 ? (
        <EmptyState title="No imports yet" description="Connect a source to see it here." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#1E293B] text-[13px] text-white">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Source</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Skills found</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {imports.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-900">
                    {sourceLabel({ source_kind: record.sourceKind, source_ref: record.sourceRef })}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(record.createdAt)}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-900">{record.skillsFound}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {record.status === "ok" ? "OK" : "Failed"}
                    {record.message ? <span className="block text-xs text-slate-500">{record.message}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

