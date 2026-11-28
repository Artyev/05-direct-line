import Link from "next/link";

export default function Home() {
  return (
    <main className="flex-1 grid place-items-center p-8">
      <div className="max-w-md space-y-3 text-center">
        <h1 className="text-2xl font-semibold">Direct Line</h1>
        <p className="text-stone-600">The candidate app is under construction.</p>
        <Link href="/board" className="text-teal-700 underline">Open JobBoard (simulated job portal) →</Link>
      </div>
    </main>
  );
}
