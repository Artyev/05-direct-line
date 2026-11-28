import Link from "next/link";
import { notFound } from "next/navigation";
import { getOffer } from "@/lib/board";
import { ApplyForm } from "./apply-form";

export default async function ApplyPage({ params }: PageProps<"/board/offers/[id]/apply">) {
  const { id } = await params;
  const offer = await getOffer(id);
  if (!offer) notFound();

  return (
    <div className="max-w-2xl mx-auto bg-white border border-stone-200 rounded-xl p-6 space-y-6">
      <div>
        <Link href={`/board/offers/${offer.id}`} className="text-sm text-teal-700 hover:underline">← Back to the offer</Link>
        <h1 className="text-xl font-semibold mt-3">Apply: {offer.title}</h1>
        <p className="text-stone-600 text-sm">{offer.employer} · {offer.location}</p>
      </div>
      <ApplyForm offerId={offer.id} />
    </div>
  );
}
