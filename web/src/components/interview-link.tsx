// Entry point to the skills interview from the review lists (onboarding step 2, My experience → To review).
import Link from "next/link";
import { ChatBubbleIcon } from "@/components/icons";

export function InterviewLink() {
  return (
    <Link
      href="/interview"
      className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100"
    >
      <ChatBubbleIcon size={16} />
      Prefer a conversation? Start the skills interview →
    </Link>
  );
}
