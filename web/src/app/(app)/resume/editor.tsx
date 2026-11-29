"use client";

// Editor on /resume: tabs for the resume text and the cover letter, manual save, and the "Edit with AI" field.
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ResumeDraft } from "@/lib/resume-draft";
import { saveResumeAction, suggestEditAction, type ResumeActionResult } from "./actions";

const initial: ResumeActionResult = { ok: false };

type Tab = "resume" | "letter";

export function Editor({ offerId, draft, tab }: { offerId: string; draft: ResumeDraft; tab: Tab }) {
  const [active, setActive] = useState<Tab>(tab);
  const [saveState, saveAction, saving] = useActionState(saveResumeAction, initial);
  const [editState, editAction, editing] = useActionState(suggestEditAction, initial);

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Editor" className="flex gap-1 border-b border-slate-200">
        {(["resume", "letter"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={active === value}
            onClick={() => setActive(value)}
            className={`rounded-t-md px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              active === value ? "border-b-2 border-blue-700 text-blue-700" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {value === "resume" ? "Resume text" : "Cover letter"}
          </button>
        ))}
      </div>

      <form action={saveAction} className="space-y-4">
        <input type="hidden" name="offerId" value={offerId} />
        <div hidden={active !== "resume"} className="space-y-4">
          <div>
            <label htmlFor="summary" className="block text-sm font-medium text-slate-900">
              Professional summary
            </label>
            <textarea
              id="summary"
              name="summary"
              defaultValue={draft.summary}
              rows={4}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500"
            />
          </div>
          {draft.projects.length > 0 ? (
            <p className="text-xs text-slate-500">Projects are ordered by relevance to this job.</p>
          ) : null}
          {draft.projects.flatMap((project) =>
            project.bullets.map((bullet, index) => {
              const id = `bullet-${project.factId}-${index}`;
              return (
                <div key={id}>
                  <label htmlFor={id} className="block text-sm font-medium text-slate-900">
                    {project.name} — bullet {index + 1}
                  </label>
                  <textarea
                    id={id}
                    name="bullet"
                    defaultValue={bullet.text}
                    rows={2}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500"
                  />
                  <input type="hidden" name="bulletFactIds" value={bullet.factIds.join(",")} />
                </div>
              );
            }),
          )}
        </div>
        <div hidden={active !== "letter"}>
          <label htmlFor="coverLetter" className="block text-sm font-medium text-slate-900">
            Cover letter ({draft.coverLetter.language === "sk" ? "Slovak" : "English"})
          </label>
          <textarea
            id="coverLetter"
            name="coverLetter"
            defaultValue={draft.coverLetter.text}
            rows={12}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500"
          />
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? "Checking claims…" : "Save"}
          </Button>
          {saveState.message ? (
            <p className={`text-sm ${saveState.ok ? "text-green-700" : "text-red-700"}`}>{saveState.message}</p>
          ) : null}
        </div>
      </form>

      <form action={editAction} className="space-y-2 border-t border-slate-200 pt-4">
        <input type="hidden" name="offerId" value={offerId} />
        <label htmlFor="instruction" className="block text-sm font-medium text-slate-900">
          Edit with AI
        </label>
        <input
          id="instruction"
          name="instruction"
          placeholder="Shorten the project description"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500"
        />
        <div className="flex items-center gap-3">
          <Button type="submit" variant="secondary" disabled={editing}>
            {editing ? "Rewriting…" : "Suggest edit"}
          </Button>
          {editState.errors?.instruction ? (
            <p className="text-sm text-red-700">{editState.errors.instruction}</p>
          ) : null}
          {editState.message ? (
            <p className={`text-sm ${editState.ok ? "text-green-700" : "text-red-700"}`}>{editState.message}</p>
          ) : null}
        </div>
      </form>
    </div>
  );
}
