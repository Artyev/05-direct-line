"use client";

// Client-side sidebar nav: highlights the active item using usePathname.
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
