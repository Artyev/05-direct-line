// Simple white card with a slate border and rounded corners.
import type { ReactNode } from "react";

export function Card({
  children,
  className = "",
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag className={`rounded-xl border border-slate-200 bg-white p-6 ${className}`}>{children}</Tag>
  );
}
