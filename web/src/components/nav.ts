// Single source of truth for navigation: four sections in the sidebar, each with the pages it groups (shown as
// tabs under the page header), plus Preferences at the bottom. Pure helpers decide what is active for a path.
// Sub-pages that are reached from inside a section (the tailored resume is opened from a job) are listed in `pages`:
// they keep their section and parent tab active but get no menu entry of their own.
import type { ComponentType, SVGProps } from "react";
import { BriefcaseIcon, SendIcon, SlidersIcon, SparklesIcon, UserIcon } from "./icons";

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

export type NavTab = { href: string; label: string };

/** A page without its own menu entry; `parent` is the tab it belongs under. */
export type NavPage = NavTab & { parent: string };

export type NavSection = { href: string; label: string; icon: Icon; tabs: NavTab[]; pages?: NavPage[] };

export const NAV: NavSection[] = [
  {
    href: "/jobs",
    label: "Jobs",
    icon: BriefcaseIcon,
    tabs: [
      { href: "/jobs", label: "Matches" },
      { href: "/reports", label: "Daily reports" },
    ],
    pages: [{ href: "/resume", label: "Tailored resume", parent: "/jobs" }],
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
  { href: "/applications", label: "Applications", icon: SendIcon, tabs: [] },
];

export const PREFERENCES: NavSection = { href: "/preferences", label: "Preferences", icon: SlidersIcon, tabs: [] };

const matches = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The sub-page (no menu entry) a path is on, if any. */
export function pageFor(pathname: string): NavPage | null {
  for (const section of NAV) {
    const page = section.pages?.find((candidate) => matches(pathname, candidate.href));
    if (page) return page;
  }
  return null;
}

/** The section a path belongs to (its own page or one of its tabs); null for pages outside the sections. */
export function sectionFor(pathname: string): NavSection | null {
  for (const section of [...NAV, PREFERENCES]) {
    if (
      matches(pathname, section.href) ||
      section.tabs.some((tab) => matches(pathname, tab.href)) ||
      section.pages?.some((page) => matches(pathname, page.href))
    ) {
      return section;
    }
  }
  return null;
}

/** The tab of the section that is open for this path (a sub-page opens its parent tab); null without tabs. */
export function tabFor(pathname: string): NavTab | null {
  const section = sectionFor(pathname);
  const target = pageFor(pathname)?.parent ?? pathname;
  return section?.tabs.find((tab) => matches(target, tab.href)) ?? null;
}
