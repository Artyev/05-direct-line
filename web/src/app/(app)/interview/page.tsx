// Skills interview (pitch slide 6): one question at a time about what the student did themselves, plus
// "keep it current" updates. The transcript is the state (lib/interview.ts chatState); reads SQLite while
// rendering → connection() first; the segment has loading.tsx and error.tsx.
import type { Metadata } from "next";
import { connection } from "next/server";
import { chatState } from "@/lib/interview";
import { listTranscript, loadQueue } from "@/lib/interview-store";
import { PageHeader } from "@/components/ui/page-header";
import { InterviewChat, type ChatMessage } from "./interview-chat";

export const metadata: Metadata = { title: "Interview" };

export default async function InterviewPage() {
  await connection();
  const [transcript, queue] = await Promise.all([listTranscript(), loadQueue()]);
  const state = chatState(transcript);


  const messages: ChatMessage[] = transcript.map((entry) => ({
    id: entry.id,
    role: entry.role,
    body: entry.body,
    kind: entry.meta.type,
    undoable: entry.meta.type === "saved" && !entry.meta.undone,
    undone: entry.meta.type === "saved" && entry.meta.undone,
    confirmState: entry.meta.type === "confirm" ? entry.meta.state : null,
  }));

  return (
    <div>
      <PageHeader
        title="Skills interview"
        subtitle="Confirm what you know and did — and keep it current as your experience grows."
      />
      <InterviewChat
        messages={messages}
        started={state.started}
        currentSkill={state.current?.skillName ?? null}
        remaining={queue.filter((question) => !state.skipped.has(question.id)).length}
      />
    </div>
  );
}
