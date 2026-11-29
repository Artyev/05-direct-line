// JobMaxxer app shell (glass theme, see globals.css): left sidebar + top bar with breadcrumb and (for the demo profile) a "Demo data" label.
// IBM Plex fonts are applied here only; JobBoard keeps Geist.
import { DEMO_EMAIL } from "@/lib/demo-profile";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { getProfile } from "@/lib/profile";
import { MobileNav, SectionTabs, SidebarNav } from "@/components/sidebar-nav";
import { ProfileChip } from "@/components/profile-chip";
import { BrandMark } from "@/components/brand-mark";
import { PRODUCT_NAME } from "@/lib/brand";
import { Breadcrumb } from "@/components/ui/breadcrumb";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: { template: `%s · ${PRODUCT_NAME}`, default: PRODUCT_NAME },
};


/** Profile-dependent parts of the shell. They read SQLite, so they render inside <Suspense> (Cache Components). */
async function ProfileGuard() {
  const profile = await getProfile();
  if (!profile) redirect("/onboarding");
  return null;
}

async function SidebarProfile() {
  const profile = await getProfile();
  return profile ? <ProfileChip name={profile.name} /> : null;
}

async function DemoLabel() {
  const profile = await getProfile();
  return profile?.email === DEMO_EMAIL ? <span className="text-xs text-amber-700">Demo data · SIMULATED student and history</span> : null;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={`${plexSans.variable} ${plexMono.variable} theme-glass min-h-screen font-sans`}>
      <Suspense fallback={null}>
        <ProfileGuard />
      </Suspense>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[210px] shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-slate-50 px-4 py-6 md:flex">
          <Link href="/jobs" className="mb-8">
            <BrandMark />
          </Link>
          <Suspense fallback={<div className="h-64" />}>
            <SidebarNav />
          </Suspense>
          <div className="mt-auto flex flex-col gap-3 pt-6">
            <Link href="/board" className="text-xs text-slate-500 hover:text-slate-900">
              Open JobBoard (simulated portal)
            </Link>
            <Suspense fallback={<div className="h-12 rounded-md border border-slate-200 bg-white" />}>
              <SidebarProfile />
            </Suspense>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-4 md:px-9">
            <Link href="/jobs" className="md:hidden">
              <BrandMark />
            </Link>
            <span className="hidden md:block">
              <Suspense fallback={<span />}>
                <Breadcrumb />
              </Suspense>
            </span>
            <Suspense fallback={null}>
              <DemoLabel />
            </Suspense>
          </header>
          <Suspense fallback={null}>
            <MobileNav />
          </Suspense>
          <main className="mx-auto w-full max-w-[1160px] px-4 py-6 md:px-9 md:py-9">
            <Suspense fallback={null}>
              <SectionTabs />
            </Suspense>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
