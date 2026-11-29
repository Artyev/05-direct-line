// Single source of truth for navigation: five sections in the sidebar, each with the pages it groups (shown as
// tabs under the page header), plus Preferences at the bottom. Pure helpers decide what is active for a path.
import type { ComponentType, SVGProps } from "react";
import { BriefcaseIcon, DocumentIcon, SendIcon, SlidersIcon, SparklesIcon, UserIcon } from "./icons";

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

export type NavTab = { href: string; label: string };

export type NavSection = { href: string; label: string; icon: Icon; tabs: NavTab[] };

export const NAV: NavSection[] = [
  {
    href: "/jobs",
    label: "Jobs",
    icon: BriefcaseIcon,
    tabs: [
      { href: "/jobs", label: "Matches" },
      { href: "/reports", label: "Daily reports" },
    ],
  },
  {
    href: "/skills",
    label: "Skills",
    icon: SparklesIcon,
    tabs: [
      { href: "/skills", label: "Skill gaps" },
      { href: "/goals", label: "Weekly goals" },
    ],
  },
  {
    href: "/experience",
    label: "Profile",
    icon: UserIcon,
    tabs: [
      { href: "/experience", label: "Experience" },
      { href: "/interview", label: "Skills interview" },
      { href: "/integrations", label: "Sources" },
    ],
  },
  { href: "/resume", label: "Resume", icon: DocumentIcon, tabs: [] },
  { href: "/applications", label: "Applications", icon: SendIcon, tabs: [] },
];

export const PREFERENCES: NavSection = { href: "/preferences", label: "Preferences", icon: SlidersIcon, tabs: [] };

const matches = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The section a path belongs to (its own page or one of its tabs); null for pages outside the sections. */
export function sectionFor(pathname: string): NavSection | null {
  for (const section of [...NAV, PREFERENCES]) {
    if (matches(pathname, section.href) || section.tabs.some((tab) => matches(pathname, tab.href))) return section;
  }
  return null;
}

/** The tab of the section that is open for this path; null when the section has no tabs. */
export function tabFor(pathname: string): NavTab | null {
  const section = sectionFor(pathname);
  return section?.tabs.find((tab) => matches(pathname, tab.href)) ?? null;
}
