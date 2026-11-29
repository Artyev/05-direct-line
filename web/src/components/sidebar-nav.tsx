"use client";

// Client-side navigation: the sidebar (md and up), a compact strip for narrow screens, and the tabs of the open
// section. All read the NAV config and highlight the active entry using usePathname.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, PREFERENCES, sectionFor, tabFor, type NavSection } from "@/components/nav";

function Item({ section, active, compact = false }: { section: NavSection; active: boolean; compact?: boolean }) {
  const Icon = section.icon;
  return (
    <Link
      href={section.href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-md text-sm ${compact ? "min-h-11 shrink-0 px-3" : "px-3 py-2"} ${
        active ? "bg-blue-50 font-medium text-blue-700" : "text-slate-700 hover:bg-slate-100"
      }`}
    >
      <Icon size={compact ? 16 : 18} />
      {section.label}
    </Link>
  );
}

export function SidebarNav() {
  const active = sectionFor(usePathname());
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map((section) => (
        <Item key={section.href} section={section} active={active?.href === section.href} />
      ))}
      <div className="my-3 border-t border-slate-200" />
      <Item section={PREFERENCES} active={active?.href === PREFERENCES.href} />
    </nav>
  );
}

/** Narrow screens: the same sections as a horizontally scrollable strip under the top bar. */
export function MobileNav() {
  const active = sectionFor(usePathname());
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4 py-2 md:hidden">
      {[...NAV, PREFERENCES].map((section) => (
        <Item key={section.href} section={section} active={active?.href === section.href} compact />
      ))}
    </nav>
  );
}

/** Tabs of the open section (e.g. Jobs: Matches · Daily reports), shown above the page content. */
export function SectionTabs() {
  const pathname = usePathname();
  const section = sectionFor(pathname);
  const current = tabFor(pathname);
  if (!section || section.tabs.length === 0) return null;
  return (
    <nav aria-label={`${section.label} pages`} className="mb-6 flex gap-1 border-b border-slate-200">
      {section.tabs.map((tab) => {
        const active = current?.href === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              active ? "border-blue-500 font-medium text-blue-700" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
