// The main way to confirm imported findings: one card that leads to the skills interview (one question at a
// time). Used on onboarding step 2 and My experience → To review; the card list below it is the secondary path.
import { ChatBubbleIcon } from "@/components/icons";
import { LinkButton } from "@/components/ui/button";

export function InterviewLink({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50 px-5 py-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-blue-700">
          <ChatBubbleIcon size={20} />
        </span>
        <div>
          <p className="font-medium text-slate-900">
            {count === 1 ? "1 finding to confirm" : `${count} findings to confirm`}
          </p>
          <p className="text-sm text-slate-600">
            The skills interview asks what you did yourself, one question at a time. Nothing is verified without you.
          </p>
        </div>
      </div>
      <LinkButton href="/interview">Start the skills interview</LinkButton>
    </div>
  );
}
