"use client";

// "About you" form: creates the profile on onboarding step 1 and edits it on /preferences (same upsert action).
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createProfileAction, type ActionResult } from "./actions";

const INITIAL: ActionResult = { ok: false };

/** A value echoed back after a validation error (see ActionResult.values). */
const echo = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

export type Identity = { name: string; email: string; city: string; headline: string };

export function IdentityForm({ identity }: { identity?: Identity }) {
  const [state, formAction, pending] = useActionState(createProfileAction, INITIAL);

  return (
    <Card>
      <h2 className="text-lg font-semibold text-slate-900">About you</h2>
      <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-slate-900">Name</label>
          <input
            id="name"
            name="name"
            defaultValue={echo(state.values?.name) ?? identity?.name ?? ""}
            required
            maxLength={80}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.name ? <p className="mt-1 text-xs text-red-700">{state.errors.name}</p> : null}
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-900">E-mail (needed to send applications)</label>
          <input
            id="email"
            name="email"
            defaultValue={echo(state.values?.email) ?? identity?.email ?? ""}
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
            defaultValue={echo(state.values?.city) ?? identity?.city ?? ""}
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
            defaultValue={echo(state.values?.headline) ?? identity?.headline ?? ""}
            maxLength={80}
            placeholder="Junior Java developer"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          {state.errors?.headline ? <p className="mt-1 text-xs text-red-700">{state.errors.headline}</p> : null}
        </div>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : identity ? "Save details" : "Save profile"}</Button>
          {state.message ? (
            <p role="status" className="text-sm text-green-700">
              {state.message}
            </p>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
