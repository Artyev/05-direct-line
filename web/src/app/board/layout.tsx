import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { template: "%s · JobBoard (demo)", default: "JobBoard (demo)" },
  description: "Simulated job portal used to demonstrate Direct Line. No real applications are sent.",
};

export default function BoardLayout({ children }: LayoutProps<"/board">) {
  return (
    <div className="min-h-full flex flex-col bg-stone-50 text-stone-900">
      <div className="bg-amber-100 text-amber-900 text-sm text-center px-4 py-2 border-b border-amber-200">
        <strong>Simulated job portal</strong> — a demo for Direct Line. Applications are stored locally and{" "}
        <strong>never sent to real employers</strong>.
      </div>
      <header className="bg-white border-b border-stone-200">
        <div className="mx-auto max-w-5xl px-6 h-16 flex items-center justify-between">
          <Link href="/board" className="flex items-center gap-2 font-semibold text-lg">
            <span className="inline-grid place-items-center size-8 rounded-lg bg-teal-700 text-white text-sm">JB</span>
            JobBoard <span className="text-stone-400 font-normal text-sm">demo</span>
          </Link>
          <nav className="text-sm text-stone-600 flex gap-6">
            <Link href="/board" className="hover:text-teal-700">Jobs</Link>
          </nav>
        </div>
      </header>
      <main className="flex-1 mx-auto w-full max-w-5xl px-6 py-8">{children}</main>
      <footer className="border-t border-stone-200 bg-white text-xs text-stone-500">
        <div className="mx-auto max-w-5xl px-6 py-4">
          Job offers: public snapshot of profesia.sk taken on 28 Nov 2026, recruiter contacts removed. JobBoard is a
          hackathon mock-up and is not affiliated with Profesia.
        </div>
      </footer>
    </div>
  );
}
