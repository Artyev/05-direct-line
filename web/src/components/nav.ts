// Single source of truth for the sidebar navigation. `enabled: false` items render muted, not as links.
import type { ComponentType, SVGProps } from "react";
import {
  BriefcaseIcon,
  ChatBubbleIcon,
  DocumentIcon,
  PlugIcon,
  ReceiptIcon,
  SendIcon,
  SparklesIcon,
  TargetIcon,
  UserIcon,
} from "@/components/icons";

export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
  enabled: boolean;
};

export const NAV: NavItem[] = [
  { href: "/jobs", label: "Jobs", icon: BriefcaseIcon, enabled: true },
  { href: "/skills", label: "Skill gaps", icon: SparklesIcon, enabled: true },
  { href: "/goals", label: "Weekly goals", icon: TargetIcon, enabled: true },
  { href: "/resume", label: "Resume", icon: DocumentIcon, enabled: true },
  { href: "/experience", label: "My experience", icon: UserIcon, enabled: true },
  { href: "/interview", label: "Interview", icon: ChatBubbleIcon, enabled: true },
  { href: "/applications", label: "Applications", icon: SendIcon, enabled: true },
  { href: "/receipt", label: "Hassle Receipt", icon: ReceiptIcon, enabled: true },
];

export const INTEGRATIONS_ITEM: NavItem = {
  href: "/integrations",
  label: "Integrations",
  icon: PlugIcon,
  enabled: true,
};

