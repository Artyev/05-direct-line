"use client";
// Breadcrumb in the top bar, shown only below the first level: "Jobs › Details", "Jobs › Tailored resume".
// Section tabs already say where you are on first-level pages.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { pageFor, sectionFor, tabFor } from "@/components/nav";

export function Breadcrumb() {
  const pathname = usePathname();
  const section = sectionFor(pathname);
  const tab = tabFor(pathname);
  const page = pageFor(pathname);
  const isDetail = tab !== null && pathname !== tab.href;
  if (!section || !isDetail) return null;
  return (
    <nav aria-label="Breadcrumb" className="text-sm">
      <ol className="flex items-center gap-2">
        <li>
          <Link href={tab.href} className="text-slate-500 hover:text-slate-900">
            {section.label}
          </Link>
        </li>
        <li aria-hidden className="text-slate-400">
          ›
        </li>
        <li className="font-medium text-slate-900">{page?.label ?? "Details"}</li>
      </ol>
    </nav>
  );
}
