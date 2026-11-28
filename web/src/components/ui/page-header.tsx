// Page title block: 40px bold title, muted subtitle, optional right-aligned actions.
import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-[40px] leading-tight font-bold text-slate-900">{title}</h1>
        {subtitle ? <p className="mt-2 text-base text-slate-600">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2 pt-2">{actions}</div> : null}
    </div>
  );
}
