// Status pill for a skill: verified / partial / needs_review / no_experience / missing.
import type { ReqStatus } from "@/lib/matching";
import { AlertCircleIcon, CheckIcon, ClockIcon, MinusIcon } from "@/components/icons";

const STYLES: Record<ReqStatus, { label: string; className: string; Icon: typeof CheckIcon }> = {
  verified: { label: "Verified", className: "text-green-700", Icon: CheckIcon },
  partial: { label: "Partial match", className: "text-amber-700", Icon: AlertCircleIcon },
  needs_review: { label: "Needs review", className: "text-slate-600", Icon: ClockIcon },
  no_experience: { label: "No experience", className: "text-red-700", Icon: MinusIcon },
  missing: { label: "Not confirmed", className: "text-slate-500", Icon: MinusIcon },
};

export function StatusBadge({ status }: { status: ReqStatus }) {
  const { label, className, Icon } = STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium ${className}`}>
      <Icon size={16} />
      {label}
    </span>
  );
}
