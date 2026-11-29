// "Needs your confirmation" list on /applications: emails the matcher could not tie to exactly one application,
// plus the collapsed list of unrelated emails. Server component; the buttons are EmailConfirmForm.
import type { EmailMatch } from "@/lib/email-match";
import type { InboxEmail } from "@/lib/inbox";
import { formatDateTime } from "@/lib/format";
import { EmailConfirmForm } from "./email-confirm-form";
import { EmailItem } from "./email-item";

export type ConfirmEntry = { email: InboxEmail; match: EmailMatch; candidates: { id: number; label: string }[] };

export function InboxReview({ confirm, unrelated }: { confirm: ConfirmEntry[]; unrelated: InboxEmail[] }) {
  if (confirm.length === 0 && unrelated.length === 0) return null;
  return (
    <section aria-labelledby="inbox-review" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <h2 id="inbox-review" className="text-sm font-semibold text-slate-900">
        Needs your confirmation <span className="font-mono text-xs text-slate-600">{confirm.length}</span>
      </h2>
      {confirm.length === 0 ? (
        <p className="text-sm text-slate-700">Every employer email is matched.</p>
      ) : (
        <ul className="space-y-3">
          {confirm.map(({ email, match, candidates }) => (
            <li key={email.id}>
              <EmailItem email={email} receivedLabel={formatDateTime(email.receivedAt)} />
              <p className="mt-1 text-xs text-slate-700">
                {match.reason} Looks like: <strong>{match.kind}</strong>.
              </p>
              <EmailConfirmForm emailId={email.id} candidates={candidates} />
            </li>
          ))}
        </ul>
      )}
      {unrelated.length > 0 ? (
        <details className="text-sm text-slate-700">
          <summary className="cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-500">
            {unrelated.length} other email(s) not about your applications
          </summary>
          <ul className="mt-2 space-y-2">
            {unrelated.map((email) => (
              <li key={email.id}>
                <EmailItem email={email} receivedLabel={formatDateTime(email.receivedAt)} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
