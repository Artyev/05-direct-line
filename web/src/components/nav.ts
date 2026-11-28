// Single source of truth for the sidebar navigation. `enabled: false` items render muted, not as links.
import type { ComponentType, SVGProps } from "react";
import {
  BriefcaseIcon,
  DocumentIcon,
  PlugIcon,
  SendIcon,
  SparklesIcon,
  UserIcon,
} from "@/components/icons";

export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
  enabled: boolean;
};

export const NAV: NavItem[] = [
  { href: "/jobs", label: "Jobs", icon: BriefcaseIcon, enabled: false },
  { href: "/skills", label: "Skill gaps", icon: SparklesIcon, enabled: false },
  { href: "/resume", label: "Resume", icon: DocumentIcon, enabled: false },
  { href: "/experience", label: "My experience", icon: UserIcon, enabled: true },
  { href: "/applications", label: "Applications", icon: SendIcon, enabled: false },
];

export const INTEGRATIONS_ITEM: NavItem = {
  href: "/integrations",
  label: "Integrations",
  icon: PlugIcon,
  enabled: false,
};
