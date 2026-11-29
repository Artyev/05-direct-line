"use client";

// Shared chrome for the three import pages: title, tabs, error banner and a pending label.
import type { ReactNode } from "react";
import Link from "next/link";
import type { ImportFrom } from "./import-from";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function SubmitButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Reading source… / Asking the AI…" : children}
    </Button>
  );
}

export function ErrorBanner({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {error}
    </p>
  );
}

/** Hidden field that tells the import action where to continue. */
export function FromField({ from }: { from: ImportFrom }) {
  return <input type="hidden" name="from" value={from} />;
}

export function ImportShell({
  title,
  subtitle,
  from,
  children,
}: {
  title: string;
  subtitle: string;
  from: ImportFrom;
  children: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <Link href={from === "app" ? "/integrations" : "/onboarding?step=1"} className="text-sm text-blue-700 underline-offset-2 hover:underline">
        ← {from === "app" ? "Back to Sources" : "Back to step 1"}
      </Link>
      <div>
        <h1 className="text-4xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-base text-slate-600">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

