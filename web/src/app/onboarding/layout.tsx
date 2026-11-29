// Onboarding shell (glass theme): no sidebar, header with the JobMaxxer mark only. IBM Plex fonts scoped here.
import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { BrandMark } from "@/components/brand-mark";
import { PRODUCT_NAME, TAGLINE } from "@/lib/brand";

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
  title: { template: `%s · ${PRODUCT_NAME}`, default: `Get started · ${PRODUCT_NAME}` },
};

export default function OnboardingLayout({ children }: LayoutProps<"/onboarding">) {
  return (
    <div className={`${plexSans.variable} ${plexMono.variable} theme-glass min-h-screen font-sans`}>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1160px] items-center gap-2 px-4 py-4 md:px-9">
          <Link href="/onboarding">
            <BrandMark />
          </Link>
          <p className="ml-auto hidden text-sm text-slate-600 sm:block">{TAGLINE}</p>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1160px] px-4 py-6 md:px-9 md:py-9">{children}</main>
    </div>
  );
}
