import Link from "next/link";
import { listCities, listOffers } from "@/lib/board";
import { formatDate } from "@/lib/format";

export const metadata = { title: "IT jobs" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function BoardPage({ searchParams }: PageProps<"/board">) {
  const sp = await searchParams;
  const q = one(sp.q);
  const city = one(sp.city);
  const junior = one(sp.junior) === "1";
  const page = Number(one(sp.page)) || 1;
  const [{ items, total, pages }, cities] = await Promise.all([
    listOffers({ q, city, junior, page }),
    listCities(),
  ]);

  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (city) u.set("city", city);
    if (junior) u.set("junior", "1");
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return s ? `/board?${s}` : "/board";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">IT jobs in Slovakia</h1>
        <p className="text-stone-500 text-sm mt-1">{total.toLocaleString("en")} offers</p>
      </div>

      <form action="/board" className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap gap-3 items-end">
        <label className="flex-1 min-w-56 text-sm">
          <span className="block text-stone-600 mb-1">Keyword</span>
          <input
            name="q"
            defaultValue={q}
            placeholder="e.g. Java, DevOps, company"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </label>
        <label className="text-sm">
          <span className="block text-stone-600 mb-1">City</span>
          <select name="city" defaultValue={city} className="rounded-lg border border-stone-300 px-3 py-2 bg-white">
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c.city} value={c.city}>
                {c.city} ({c.n})
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm flex items-center gap-2 py-2">
          <input type="checkbox" name="junior" value="1" defaultChecked={junior} className="size-4 accent-teal-700" />
          Junior / graduate
        </label>
        <button className="rounded-lg bg-teal-700 text-white px-5 py-2 text-sm font-medium hover:bg-teal-800">
          Search
        </button>
      </form>

      {items.length === 0 ? (
        <p className="text-stone-500">No offers match these filters.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((o) => (
            <li key={o.id}>
              <Link
                href={`/board/offers/${o.id}`}
                className="block bg-white border border-stone-200 rounded-xl p-4 hover:border-teal-600 hover:shadow-sm transition"
              >
                <div className="flex justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-medium text-teal-800 truncate">{o.title}</h2>
                    <p className="text-sm text-stone-600 truncate">
                      {o.employer} · {o.city !== "Other" ? o.city : o.location}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {o.salary_text && <p className="text-sm font-medium">{o.salary_text}</p>}
                    <p className="text-xs text-stone-500">{formatDate(o.date_posted)}</p>
                  </div>
                </div>
                {o.junior === 1 && (
                  <span className="inline-block mt-2 text-xs rounded-full bg-teal-50 text-teal-800 px-2 py-0.5 border border-teal-200">
                    Junior / graduate
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
          {page > 1 ? <Link href={pageHref(page - 1)} className="text-teal-700 hover:underline">← Previous</Link> : <span />}
          <span className="text-stone-500">Page {page} of {pages}</span>
          {page < pages ? <Link href={pageHref(page + 1)} className="text-teal-700 hover:underline">Next →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
