// Onboarding shell: no sidebar, header with logo only. IBM Plex fonts scoped here.
import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { LogoMark } from "@/components/icons";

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
  title: { template: "%s · Direct Line", default: "Get started · Direct Line" },
};

export default function OnboardingLayout({ children }: LayoutProps<"/onboarding">) {
  return (
    <div className={`${plexSans.variable} ${plexMono.variable} min-h-screen bg-slate-50 font-sans text-slate-900`}>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1160px] items-center gap-2 px-9 py-4">
          <Link href="/onboarding" className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-md bg-blue-700 text-white">
              <LogoMark size={18} />
            </span>
            <span className="text-xl font-semibold">Direct Line</span>
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1160px] px-9 py-9">{children}</main>
    </div>
  );
}
