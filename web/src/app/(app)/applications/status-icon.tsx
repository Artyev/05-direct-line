// Status icon + label for the applications table and the detail panel (design: Verified/Partial/None colours).
// Interview / Offer / Rejected can only come from SIMULATED employer replies or the SIMULATED inbox in this prototype,
// so those statuses always carry the SIMULATED tag.
import { AlertCircleIcon, CheckIcon, ClockIcon, MinusIcon } from "@/components/icons";
import type { ApplicationStatus } from "@/lib/applications";

const LABELS: Record<ApplicationStatus, string> = {
  sent: "Awaiting reply",
  interview: "Interview",
  rejected: "Rejected",
  offer: "Offer",
};

export function statusLabel(status: ApplicationStatus): string {
  return LABELS[status];
}

export function StatusIcon({ status }: { status: ApplicationStatus }) {
  if (status === "interview" || status === "offer") {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 whitespace-nowrap text-green-700">
        <CheckIcon size={16} />
        {LABELS[status]}
        <SimulatedLabel />
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 whitespace-nowrap text-red-700">
        <MinusIcon size={16} />
        {LABELS[status]}
        <SimulatedLabel />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-600">
      <ClockIcon size={16} />
      {LABELS[status]}
    </span>
  );
}

export function SimulatedLabel() {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">
      <AlertCircleIcon size={12} />
      SIMULATED
    </span>
  );
}

