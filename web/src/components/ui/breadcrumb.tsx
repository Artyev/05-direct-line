"use client";
// Breadcrumb "Direct Line › Page" in the top bar; the page name comes from the NAV config and the current path.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { INTEGRATIONS_ITEM, NAV } from "@/components/nav";

export function Breadcrumb() {
  const pathname = usePathname();
  const item = [...NAV, INTEGRATIONS_ITEM].find(
    (entry) => pathname === entry.href || pathname.startsWith(`${entry.href}/`),
  );
  return (
    <nav aria-label="Breadcrumb" className="text-sm">
      <ol className="flex items-center gap-2">
        <li>
          <Link href="/" className="text-slate-500 hover:text-slate-900">
            Direct Line
          </Link>
        </li>
        {item ? (
          <>
            <li aria-hidden className="text-slate-400">
              ›
            </li>
            <li className="font-medium text-slate-900">{item.label}</li>
          </>
        ) : null}
      </ol>
    </nav>
  );
}
