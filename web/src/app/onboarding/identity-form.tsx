"use client";

// "About you" form for creating the profile (step 1, no profile yet).
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createProfileAction, type ActionResult } from "./actions";

const INITIAL: ActionResult = { ok: false };

export function IdentityForm() {
  const [state, formAction, pending] = useActionState(createProfileAction, INITIAL);

  return (
    <Card>
      <h2 className="text-base font-semibold text-slate-900">About you</h2>
      <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-slate-900">Name</label>
          <input
            id="name"
            name="name"
            required
            maxLength={80}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.name ? <p className="mt-1 text-xs text-red-700">{state.errors.name}</p> : null}
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-900">E-mail (optional)</label>
          <input
            id="email"
            name="email"
            type="email"
            maxLength={120}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.email ? <p className="mt-1 text-xs text-red-700">{state.errors.email}</p> : null}
        </div>
        <div>
          <label htmlFor="city" className="block text-sm font-medium text-slate-900">City</label>
          <input
            id="city"
            name="city"
            maxLength={80}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.city ? <p className="mt-1 text-xs text-red-700">{state.errors.city}</p> : null}
        </div>
        <div>
          <label htmlFor="headline" className="block text-sm font-medium text-slate-900">Headline</label>
          <input
            id="headline"
            name="headline"
            maxLength={80}
            placeholder="Junior Java developer"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.headline ? <p className="mt-1 text-xs text-red-700">{state.errors.headline}</p> : null}
        </div>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</Button>
          {state.message ? <p className="text-sm text-green-700">{state.message}</p> : null}
        </div>
      </form>
    </Card>
  );
}
