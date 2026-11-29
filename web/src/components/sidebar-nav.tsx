"use client";

// Client-side navigation: the sidebar (md and up) and a scrollable strip for narrow screens; both highlight the
// active item using usePathname and read the same NAV config.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { INTEGRATIONS_ITEM, NAV, type NavItem } from "@/components/nav";

function Item({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  const shared = "flex items-center gap-3 rounded-md px-3 py-2 text-sm";
  if (!item.enabled) {
    return (
      <span
        aria-disabled="true"
        title="Not built yet"
        className={`${shared} cursor-not-allowed text-slate-400`}
      >
        <Icon size={18} />
        {item.label}
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`${shared} ${
        active ? "bg-blue-50 text-blue-700 font-medium" : "text-slate-700 hover:bg-slate-100"
      }`}
    >
      <Icon size={18} />
      {item.label}
    </Link>
  );
}

export function SidebarNav() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map((item) => (
        <Item key={item.href} item={item} active={isActive(item.href)} />
      ))}
      <div className="my-3 border-t border-slate-200" />
      <Item item={INTEGRATIONS_ITEM} active={false} />
    </nav>
  );
}

/** Narrow screens: the same items as a horizontally scrollable strip under the top bar. */
export function MobileNav() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4 py-2 md:hidden">
      {[...NAV, INTEGRATIONS_ITEM]
        .filter((item) => item.enabled)
        .map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3 text-sm ${
                active ? "bg-blue-50 font-medium text-blue-700" : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Icon size={16} />
              {item.label}
            </Link>
          );
        })}
    </nav>
  );
}
