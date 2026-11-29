// One inbox email as an expandable <details> row (subject + sender, body on click), separated by a divider. Server component.
import type { InboxEmail } from "@/lib/inbox";
import { SimulatedLabel } from "./status-icon";

export function EmailItem({ email, receivedLabel }: { email: InboxEmail; receivedLabel: string }) {
  return (
    <details className="border-t border-slate-200 pt-2 text-sm first:border-t-0 first:pt-0">
      <summary className="cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-500">
        <span className="font-medium text-slate-900">{email.subject}</span>{" "}
        {email.simulated ? <SimulatedLabel /> : null}
        <span className="block text-xs text-slate-500">
          {email.fromName ?? "Unknown sender"} {email.fromAddress ? `<${email.fromAddress}>` : ""} · {receivedLabel}
        </span>
      </summary>
      <p className="mt-2 text-sm whitespace-pre-line text-slate-700">{email.body}</p>
    </details>
  );
}
