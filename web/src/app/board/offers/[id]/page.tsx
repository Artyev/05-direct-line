import Link from "next/link";
import { notFound } from "next/navigation";
import { getOffer } from "@/lib/board";
import { formatDate } from "@/lib/format";

export default async function OfferPage({ params }: PageProps<"/board/offers/[id]">) {
  const { id } = await params;
  const offer = await getOffer(id);
  if (!offer) notFound();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <article className="bg-white border border-stone-200 rounded-xl p-6 space-y-6">
        <div>
          <Link href="/board" className="text-sm text-teal-700 hover:underline">← All jobs</Link>
          <h1 className="text-2xl font-semibold mt-3">{offer.title}</h1>
          <p className="text-stone-600 mt-1">{offer.employer}</p>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
            <Meta label="Location" value={offer.location} />
            <Meta label="Salary" value={offer.salary_text} />
            <Meta label="Employment" value={offer.employment_type} />
            <Meta label="Posted" value={formatDate(offer.date_posted)} />
          </dl>
        </div>
        {Object.entries(offer.sections).map(([heading, text]) => (
          <section key={heading}>
            <h2 className="font-medium text-stone-800 mb-1">{heading}</h2>
            <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">{text}</p>
          </section>
        ))}
        {offer.description_text && (
          <section>
            <h2 className="font-medium text-stone-800 mb-1">Job description</h2>
            <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">{offer.description_text}</p>
          </section>
        )}
      </article>

      <aside className="space-y-4 lg:sticky lg:top-6 self-start">
        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
          <Link
            href={`/board/offers/${offer.id}/apply`}
            className="block text-center rounded-lg bg-teal-700 text-white px-5 py-3 font-medium hover:bg-teal-800"
          >
            Apply for this job
          </Link>
          <p className="text-xs text-stone-500">
            Demo portal: your application is stored here and not forwarded to {offer.employer ?? "the employer"}.
          </p>
        </div>
        {offer.source_url && (
          <p className="text-xs text-stone-500 px-1">
            Source:{" "}
            <a href={offer.source_url} target="_blank" rel="noreferrer" className="underline hover:text-teal-700">
              original listing on profesia.sk
            </a>
          </p>
        )}
      </aside>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
