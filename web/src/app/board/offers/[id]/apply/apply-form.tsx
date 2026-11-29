"use client";

import { useActionState, useState } from "react";
import { formUploadError } from "@/lib/upload-limit";
import { applyAction, type ApplyState } from "../../../actions";

const initial: ApplyState = { errors: {}, values: { name: "", email: "", coverLetter: "" } };

export function ApplyForm({ offerId }: { offerId: string }) {
  const [state, action, pending] = useActionState(applyAction.bind(null, offerId), initial);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const e = { ...state.errors, cv: sizeError ?? state.errors.cv };

  return (
    <form
      action={action}
      onSubmit={(event) => {
        const error = formUploadError(event.currentTarget, "cv");
        setSizeError(error);
        if (error) event.preventDefault();
      }}
      className="space-y-5"
      noValidate
    >
      {e.offer && <p className="text-sm text-red-700">{e.offer}</p>}
      <Field label="Full name" error={e.name}>
        <input name="name" required defaultValue={state.values.name} autoComplete="name" className={input} />
      </Field>
      <Field label="E-mail" error={e.email}>
        <input name="email" type="email" required defaultValue={state.values.email} autoComplete="email" className={input} />
      </Field>
      <Field label="CV (PDF or Word, max 5 MB)" error={e.cv}>
        <input
          name="cv"
          type="file"
          accept=".pdf,.doc,.docx,application/pdf"
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-stone-100 file:px-4 file:py-2 file:text-sm hover:file:bg-stone-200"
        />
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-stone-600">…or paste your CV as text</summary>
          <textarea name="cvText" rows={6} className={`${input} mt-2`} />
        </details>
      </Field>
      <Field label="Cover letter (optional)" error={e.coverLetter}>
        <textarea name="coverLetter" rows={8} defaultValue={state.values.coverLetter} className={input} />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consent" className="mt-0.5 size-4 accent-teal-700" />
        <span>
          I understand this is a simulated portal and my application will not be sent to the employer.
          {e.consent && <span className="block text-red-700">{e.consent}</span>}
        </span>
      </label>
      <button
        disabled={pending}
        className="rounded-lg bg-teal-700 text-white px-6 py-3 font-medium hover:bg-teal-800 disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send application"}
      </button>
    </form>
  );
}

const input =
  "w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600";

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-stone-700 mb-1">{label}</label>
      {children}
      {error && <p className="text-sm text-red-700 mt-1">{error}</p>}
    </div>
  );
}
