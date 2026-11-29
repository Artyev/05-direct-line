"use server";

// Server Action for the skills interview chat. One entry point with an `intent` field so the chat has a single
// pending state; every branch validates its input, appends to the transcript and never throws to the client.
// Which question comes next is decided by code (lib/interview.ts); the LLM only reads free text.
import { revalidatePath } from "next/cache";
import {
  DONE_MESSAGE,
  FOLLOW_UP_QUESTION,
  LLM_DOWN_ANSWER,
  LLM_DOWN_UPDATE,
  afterUnclear,
  chatState,
  chipLabel,
  chipOutcome,
  isChipId,
  nextQuestion,
  openingMessage,
  questionBody,
  savedMessage,
  statusLabel,
  type InterviewDecision,
  type InterviewQuestion,
  type MessageMeta,
} from "@/lib/interview";
import { classifyAnswer, parseUpdate } from "@/lib/interview-llm";
import {
  appendMessages,
  clearTranscript,
  getMessage,
  loadQueue,
  readTranscript,
  saveDecision,
  saveUpdate,
  setMessageMeta,
  undoSave,
  type NewMessage,
} from "@/lib/interview-store";
import { formText } from "@/lib/value";

export type ChatActionResult = { ok: boolean; error?: string };

const MAX_TEXT = 500;
const NO_EXPERIENCE_NOTE = "No hands-on experience (skills interview)";

const bot = (body: string, meta: MessageMeta = { type: "info" }): NewMessage => ({ role: "bot", body, meta });
const student = (body: string, meta: MessageMeta = { type: "info" }): NewMessage => ({ role: "student", body, meta });

const questionMessage = (question: InterviewQuestion, followUp = false): NewMessage =>
  bot(followUp ? FOLLOW_UP_QUESTION : questionBody(question), {
    type: "question",
    questionId: question.id,
    skillName: question.skillName,
    followUp,
  });

/** Appends the next question (or the "done" note) after the current one was decided, skipped or given up. */
async function askNext(extraSkipped?: string): Promise<NewMessage[]> {
  const state = chatState(readTranscript());
  if (extraSkipped) state.skipped.add(extraSkipped);
  const next = nextQuestion(await loadQueue(), state.skipped);
  return [next ? questionMessage(next) : bot(DONE_MESSAGE)];
}

function refresh() {
  revalidatePath("/interview");
  revalidatePath("/experience");
  revalidatePath("/onboarding");
}

async function start(restart: boolean): Promise<ChatActionResult> {
  if (restart) clearTranscript();
  if (readTranscript().length > 0) return { ok: true };
  const queue = await loadQueue();
  const first = queue[0];
  appendMessages([bot(openingMessage(queue.length), { type: "intro" }), ...(first ? [questionMessage(first)] : [bot(DONE_MESSAGE)])]);
  return { ok: true };
}

/** The open question, re-checked against the live queue (it may have been decided on another page meanwhile). */
async function currentQuestion(): Promise<{ question: InterviewQuestion | null; followUp: boolean; stale: boolean }> {
  const state = chatState(readTranscript());
  if (!state.current) return { question: null, followUp: false, stale: false };
  const question = (await loadQueue()).find((entry) => entry.id === state.current?.questionId) ?? null;
  return { question, followUp: state.current.followUp, stale: question === null };
}

function decide(question: InterviewQuestion, decision: InterviewDecision, contribution: string): NewMessage {
  const text = decision === "no_experience" && contribution.trim().length < 3 ? NO_EXPERIENCE_NOTE : contribution;
  const saved = saveDecision(question, decision, text);
  if (!saved.ok) return bot(`I couldn't save that: ${saved.error}`);
  return bot(savedMessage(question.skillName, decision, text), {
    type: "saved",
    questionId: question.id,
    undo: saved.undo,
    undone: false,
  });
}

async function handleStale(): Promise<ChatActionResult> {
  appendMessages([bot("That question was already decided somewhere else — moving on."), ...(await askNext())]);
  return { ok: true };
}

async function chip(formData: FormData): Promise<ChatActionResult> {
  const chipId = formText(formData, "chip");
  if (!isChipId(chipId)) return { ok: false, error: "Unknown quick reply." };
  const { question, stale } = await currentQuestion();
  if (stale) return handleStale();
  if (!question) return { ok: false, error: "There is no open question right now." };

  const outcome = chipOutcome(chipId);
  const answer = student(chipLabel(chipId), { type: "answer", questionId: question.id });
  if (outcome.kind === "skip") {
    appendMessages([answer, bot(`Skipped ${question.skillName} — it stays open for later.`, { type: "skipped", questionId: question.id })]);
    appendMessages(await askNext(question.id));
  } else {
    appendMessages([answer, decide(question, outcome.decision, outcome.contribution)]);
    appendMessages(await askNext());
  }
  return { ok: true };
}

async function answer(text: string): Promise<ChatActionResult> {
  const { question, followUp, stale } = await currentQuestion();
  if (stale) return handleStale();
  if (!question) return update(text);

  appendMessages([student(text, { type: "answer", questionId: question.id })]);
  const result = await classifyAnswer(question, text);
  if (!result.ok) {
    console.warn("interview: answer classification unavailable:", result.detail);
    appendMessages([bot(LLM_DOWN_ANSWER)]);
    return { ok: true };
  }
  const { decision, contribution } = result.classification;
  if (decision !== "unclear") {
    appendMessages([decide(question, decision, contribution)]);
    appendMessages(await askNext());
  } else if (afterUnclear(followUp) === "follow_up") {
    appendMessages([questionMessage(question, true)]);
  } else {
    appendMessages([
      bot(`I still couldn't tell what you did with ${question.skillName}, so I left it open — you can decide it on My experience.`, {
        type: "skipped",
        questionId: question.id,
      }),
    ]);
    appendMessages(await askNext(question.id));
  }
  return { ok: true };
}

async function update(text: string): Promise<ChatActionResult> {
  appendMessages([student(text)]);
  const result = await parseUpdate(text);
  if (!result.ok) {
    console.warn("interview: update parsing unavailable:", result.detail);
    appendMessages([bot(LLM_DOWN_UPDATE)]);
    return { ok: true };
  }
  if (!result.update) {
    appendMessages([bot(result.reason)]);
    return { ok: true };
  }
  const pending = { ...result.update, text };
  const verb = pending.action === "add" ? "Add" : "Set";
  const quote = pending.contribution ? ` — ‘${pending.contribution}’` : "";
  appendMessages([
    bot(`${verb} ${pending.skill} — ${statusLabel(pending.status)}${quote}?`, { type: "confirm", update: pending, state: "pending" }),
  ]);
  return { ok: true };
}

function messageId(formData: FormData): number | null {
  const id = Number(formText(formData, "messageId"));
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function confirm(formData: FormData, accept: boolean): Promise<ChatActionResult> {
  const id = messageId(formData);
  const message = id === null ? null : getMessage(id);
  if (!id || !message || message.meta.type !== "confirm") return { ok: false, error: "Unknown update." };
  if (message.meta.state !== "pending") return { ok: false, error: "This update was already handled." };

  setMessageMeta(id, { ...message.meta, state: accept ? "confirmed" : "cancelled" });
  if (!accept) {
    appendMessages([bot("Cancelled — nothing was saved.")]);
    return { ok: true };
  }
  const pending = message.meta.update;
  const saved = saveUpdate(pending);
  appendMessages([
    saved.ok
      ? bot(savedMessage(pending.skill, pending.status, pending.contribution), { type: "saved", questionId: null, undo: saved.undo, undone: false })
      : bot(`I couldn't save that: ${saved.error}`),
  ]);
  return { ok: true };
}

async function undo(formData: FormData): Promise<ChatActionResult> {
  const id = messageId(formData);
  if (id === null) return { ok: false, error: "Unknown message." };
  const result = undoSave(id);
  if (!result.ok) return { ok: false, error: result.error };
  appendMessages([bot(`Undone: ${result.skillName} is back to how it was.`)]);
  // An interview that had finished asks the reopened question again.
  if (!chatState(readTranscript()).current) {
    const next = nextQuestion(await loadQueue(), chatState(readTranscript()).skipped);
    if (next) appendMessages([questionMessage(next)]);
  }
  return { ok: true };
}

export async function interviewAction(_prev: ChatActionResult, formData: FormData): Promise<ChatActionResult> {
  const intent = formText(formData, "intent");
  let result: ChatActionResult;
  try {
    switch (intent) {
      case "start":
      case "restart":
        result = await start(intent === "restart");
        break;
      case "chip":
        result = await chip(formData);
        break;
      case "answer":
      case "update": {
        const text = formText(formData, "text").trim();
        if (text.length < 1) return { ok: false, error: "Type a message first." };
        if (text.length > MAX_TEXT) return { ok: false, error: `Keep it under ${MAX_TEXT} characters.` };
        result = intent === "answer" ? await answer(text) : await update(text);
        break;
      }
      case "confirm":
      case "cancel":
        result = await confirm(formData, intent === "confirm");
        break;
      case "undo":
        result = await undo(formData);
        break;
      default:
        return { ok: false, error: "Unknown action." };
    }
  } catch (error) {
    console.error("interview action failed", error);
    return { ok: false, error: "Something went wrong while saving. Please try again." };
  }
  refresh();
  return result;
}
