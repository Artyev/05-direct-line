import Link from "next/link";

export default function BoardNotFound() {
  return (
    <div className="max-w-xl mx-auto bg-white border border-stone-200 rounded-xl p-6 space-y-3">
      <h1 className="text-lg font-semibold">This page does not exist</h1>
      <p className="text-sm text-stone-600">The job offer or application may have been removed from the snapshot.</p>
      <Link href="/board" className="text-sm text-teal-700 hover:underline">← Back to jobs</Link>
    </div>
  );
}
