// Search box on /applications (?q= title/employer). A plain GET form — no JavaScript needed.
export function SearchForm({ q, status }: { q: string; status: string }) {
  return (
    <form action="/applications" method="get" className="flex items-center gap-2">
      {status ? <input type="hidden" name="status" value={status} /> : null}
      <label htmlFor="applications-q" className="sr-only">
        Search applications
      </label>
      <input
        id="applications-q"
        name="q"
        defaultValue={q}
        placeholder="Search title or employer"
        className="w-64 rounded-md border border-slate-300 px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-blue-500"
      />
      <button
        type="submit"
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        Search
      </button>
    </form>
  );
}

