"use client";

// Chat UI for the skills interview: message log, quick-reply chips for the open question, Undo on saves,
// Confirm / Cancel on proposed updates, and one text input (answer or "keep it current" update).
// All logic runs in the Server Action (actions.ts); this component only renders and submits.
import { useActionState, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { CHIPS, type MessageMeta } from "@/lib/interview";
import { Button } from "@/components/ui/button";
import { interviewAction, type ChatActionResult } from "./actions";

export type ChatMessage = {
  id: number;
  role: "bot" | "student";
  body: string;
  kind: MessageMeta["type"];
  undoable: boolean;
  undone: boolean;
  confirmState: "pending" | "confirmed" | "cancelled" | null;
};

type Mode = "answer" | "update";

const INITIAL: ChatActionResult = { ok: true };

function Hidden({ values }: { values: Record<string, string | number> }) {
  return (
    <>
      {Object.entries(values).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
    </>
  );
}

export function InterviewChat({
  messages,
  started,
  currentSkill,
  remaining,
}: {
  messages: ChatMessage[];
  started: boolean;
  /** Skill of the open question, null when no question is waiting. */
  currentSkill: string | null;
  remaining: number;
}) {
  const [state, formAction, pending] = useActionState(interviewAction, INITIAL);
  const hasQuestion = currentSkill !== null;
  const [chosenMode, setChosenMode] = useState<Mode | null>(null);
  const mode: Mode = hasQuestion ? (chosenMode ?? "answer") : "update";
  const logRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages.length, pending]);

  if (!started) {
    return (
      <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900">A one-time skills interview</h2>
        <p className="mt-2 text-sm text-slate-600">
          {remaining > 0
            ? `I found ${remaining} ${remaining === 1 ? "thing" : "things"} in your sources to confirm.`
            : "Nothing from your sources is waiting — you can still add new experience in the chat."}{" "}
          A tool appearing in AI-assisted code is only a clue — I&apos;ll ask what <strong>you</strong> did. Every
          save can be undone.
        </p>
        <form action={formAction} className="mt-4">
          <Hidden values={{ intent: "start" }} />
          <Button type="submit" disabled={pending}>
            {pending ? "Starting…" : "Start the interview"}
          </Button>
        </form>
        {!state.ok && state.error ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {state.error}
          </p>
        ) : null}
      </section>
    );
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      formRef.current?.requestSubmit();
    }
  };

  return (
    <section aria-label="Skills interview chat" className="flex max-w-3xl flex-col rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 text-sm text-slate-600">
        <span>{remaining > 0 ? `${remaining} left to confirm` : "All findings handled"}</span>
        <form action={formAction}>
          <Hidden values={{ intent: "restart" }} />
          <button
            type="submit"
            disabled={pending}
            className="text-sm text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline disabled:opacity-60"
          >
            Restart chat (keeps saved skills)
          </button>
        </form>
      </div>

      <div ref={logRef} role="log" aria-live="polite" aria-label="Messages" className="relative max-h-[60vh] min-h-64 space-y-3 overflow-y-auto px-5 py-4">
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            pending={pending}
            formAction={formAction}
          />
        ))}
        {pending ? (
          <p className="text-sm text-slate-500" aria-live="polite">
            Thinking…
          </p>
        ) : null}
      </div>

      <div className="border-t border-slate-200 px-5 py-4">
        {hasQuestion ? (
          <div role="group" aria-label={`Quick replies about ${currentSkill}`} className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">{currentSkill}:</span>
            {CHIPS.map((chip) => (
              <form key={chip.id} action={formAction}>
                <Hidden values={{ intent: "chip", chip: chip.id }} />
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-full border border-slate-300 bg-white/80 px-3 py-1 text-sm text-slate-800 hover:border-blue-600 hover:text-blue-800 disabled:opacity-60"
                >
                  {chip.label}
                </button>
              </form>
            ))}
          </div>
        ) : null}
        {hasQuestion ? (
          <div role="radiogroup" aria-label="What are you typing?" className="mb-2 flex gap-2 text-xs">
            {(["answer", "update"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={mode === option}
                onClick={() => setChosenMode(option)}
                className={`rounded-full border px-3 py-1 ${
                  mode === option ? "border-blue-700 bg-blue-50 text-blue-800" : "border-slate-300 text-slate-600"
                }`}
              >
                {option === "answer" ? "Answer the question" : "Add or correct a skill"}
              </button>
            ))}
          </div>
        ) : null}
        <form ref={formRef} action={formAction} className="flex items-end gap-2">
          <Hidden values={{ intent: mode }} />
          <label htmlFor="interview-text" className="sr-only">
            {mode === "answer" ? "Your answer" : "Skill update"}
          </label>
          <textarea
            id="interview-text"
            name="text"
            rows={2}
            maxLength={500}
            required
            disabled={pending}
            onKeyDown={onKeyDown}
            placeholder={
              mode === "answer"
                ? "In your own words: what did you do yourself?"
                : "e.g. add React, I built the frontend of my diploma project myself"
            }
            className="min-h-[44px] flex-1 resize-none rounded-md border border-slate-300 bg-white/80 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
          <Button type="submit" disabled={pending}>
            {pending ? "Thinking…" : "Send"}
          </Button>
        </form>
        {!state.ok && state.error ? (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {state.error}
          </p>
        ) : null}
        <p className="mt-2 text-xs text-slate-500">
          Free text is read by AI (GLM-5.3) and checked by code; nothing is saved without a clear answer or your
          Confirm. Prefer forms? Use{" "}
          <Link href="/experience?tab=review" className="underline underline-offset-2 hover:text-slate-900">
            My experience
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

function MessageBubble({
  message,
  pending,
  formAction,
}: {
  message: ChatMessage;
  pending: boolean;
  formAction: (formData: FormData) => void;
}) {
  const isBot = message.role === "bot";
  const tone =
    message.kind === "saved"
      ? "border border-green-200 bg-green-50 text-slate-900"
      : message.kind === "confirm"
        ? "border border-blue-200 bg-blue-50 text-slate-900"
        : isBot
          ? "bg-slate-100 text-slate-900"
          : "bg-blue-700 text-white";

  return (
    <div className={`flex flex-col ${isBot ? "items-start" : "items-end"}`}>
      <span className="sr-only">{isBot ? "Interviewer:" : "You:"}</span>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-line ${tone} ${message.undone ? "line-through opacity-60" : ""}`}>
        {message.body}
      </div>

      {message.undoable ? (
        <form action={formAction} className="mt-1">
          <Hidden values={{ intent: "undo", messageId: message.id }} />
          <button type="submit" disabled={pending} className="text-xs text-slate-600 underline underline-offset-2 hover:text-slate-900 disabled:opacity-60">
            Undo
          </button>
        </form>
      ) : null}

      {message.confirmState === "pending" ? (
        <div className="mt-2 flex gap-2">
          <form action={formAction}>
            <Hidden values={{ intent: "confirm", messageId: message.id }} />
            <Button type="submit" disabled={pending}>
              Confirm
            </Button>
          </form>
          <form action={formAction}>
            <Hidden values={{ intent: "cancel", messageId: message.id }} />
            <Button type="submit" variant="secondary" disabled={pending}>
              Cancel
            </Button>
          </form>
        </div>
      ) : message.confirmState ? (
        <span className="mt-1 text-xs text-slate-500">{message.confirmState === "confirmed" ? "Confirmed" : "Cancelled"}</span>
      ) : null}

    </div>
  );
}
