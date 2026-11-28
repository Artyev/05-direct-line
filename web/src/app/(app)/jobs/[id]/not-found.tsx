// Shown when the offer id is not in the snapshot.
import { LinkButton } from "@/components/ui/button";

export default function JobNotFound() {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <h1 className="text-lg font-semibold text-slate-900">Job not found</h1>
      <p className="mt-2 text-sm text-slate-600">
        This offer is not in the snapshot (28 Nov 2026). It may have been removed from the source.
      </p>
      <div className="mt-5 flex justify-center">
        <LinkButton href="/jobs">Back to jobs</LinkButton>
      </div>
    </div>
  );
}
