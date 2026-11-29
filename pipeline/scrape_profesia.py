"""Scrape all IT job offers (IT category + internships + R&D) from profesia.sk (public data) into data/profesia/.

Polite by design: 1 request/second, identifies itself, only robots.txt-allowed URLs
(category listing + offer detail pages; no search forms, no send_cv).
Resumable: offers already on disk are not fetched again.

Outputs:
  data/profesia/raw/<id>.html.gz   raw offer page (for re-parsing without re-fetching)
  data/profesia/offers.jsonl       one parsed offer per line (contact persons stripped)

Usage: python pipeline/scrape_profesia.py [--categories informacne-technologie ...] [--max-pages N] [--delay 1.0]
"""
import argparse, gzip, json, re, sys, time
from pathlib import Path

import requests
from bs4 import BeautifulSoup

BASE = "https://www.profesia.sk"
# IT + the two adjacent categories that still contain IT roles (internships matter for students).
# Non-IT offers from them are filtered later by the LLM (is_it_role).
DEFAULT_CATEGORIES = ["informacne-technologie", "internship-staz", "technika-rozvoj"]
UA = "Mozilla/5.0 (compatible; DirectLineHackathonBot/0.1; student hackathon project)"
DATA = Path(__file__).resolve().parent / "data" / "profesia"
RAW = DATA / "raw"

session = requests.Session()
session.headers["User-Agent"] = UA


def get(url, delay):
    for attempt in range(4):
        try:
            r = session.get(url, timeout=30)
            time.sleep(delay)
            if r.status_code == 200:
                return r.text
            if r.status_code == 404:
                return None
            print(f"  HTTP {r.status_code} {url}", file=sys.stderr)
        except requests.RequestException as e:
            print(f"  {e.__class__.__name__} {url}", file=sys.stderr)
        time.sleep(5 * (attempt + 1))
    return None


def list_offer_ids(category, max_pages, delay):
    """Walk one category listing; return {offer_id: listing_info}."""
    offers = {}
    page = 1
    while page <= max_pages:
        html = get(f"{BASE}/praca/{category}/?page_num={page}", delay)
        if not html:
            break
        soup = BeautifulSoup(html, "lxml")
        rows = soup.select("li.list-row")
        found = 0
        for row in rows:
            a = row.select_one("h2 a[id^=offer]")
            if not a:
                continue
            oid = a["id"].removeprefix("offer")
            sal = row.select_one(".label-group .label")
            offers[oid] = {
                "id": oid,
                "url": BASE + a["href"].split("?")[0],
                "list_title": a.get_text(" ", strip=True),
                "list_employer": text(row.select_one(".employer")),
                "list_location": text(row.select_one(".job-location")),
                "list_salary": sal.get_text(" ", strip=True) if sal else None,
                "categories": [category],
            }
            found += 1
        print(f"{category} page {page}: {found} offers (total {len(offers)})")
        if found == 0:
            break
        page += 1
    return offers


def text(el):
    return el.get_text(" ", strip=True) if el else None


def parse_offer(html, meta):
    soup = BeautifulSoup(html, "lxml")
    prop = lambda name: text(soup.select_one(f"[itemprop={name}]"))
    title, employer, location = prop("title") or text(soup.find("h1")), prop("hiringOrganization"), prop("jobLocation")
    # Standard and company-branded templates both use <h4> + <div class=details-desc>.
    sections = {}
    for h4 in soup.select("h4"):
        nxt = h4.find_next_sibling()
        if nxt is not None and "details-desc" in (nxt.get("class") or []):
            sections[h4.get_text(" ", strip=True)] = nxt.get_text("\n", strip=True)
    sections.pop("Kontakt", None)  # contact person = personal data, not needed
    # Fallback: cleaned visible text of the offer (branded templates put text under <h3>/<p>).
    for junk in soup(["script", "style", "noscript", "header", "footer", "nav", "form"]):
        junk.decompose()
    body = soup.select_one("main") or soup.body
    full_text = re.sub(r"\n{2,}", "\n", body.get_text("\n", strip=True))[:12000] if body else ""
    full_text = re.sub(r"Kontaktn[aá] osoba:[^\n]*", "", full_text)
    full_text = re.sub(r"[\w.+-]+@[\w-]+\.[\w.]+", "[email]", full_text)
    full_text = re.sub(r"\+?\d[\d /]{8,}\d", "[phone]", full_text)
    overall = text(soup.select_one(".overall-info")) or ""
    position = re.search(r"Pozícia:\s*(.+?)\s+Spoločnosť:", overall)
    salary = text(soup.select_one(".salary-range"))
    return {
        **meta,
        "title": title or meta.get("list_title"),
        "employer": employer or meta.get("list_employer"),
        "location": location or meta.get("list_location"),
        "employment_type": prop("employmentType"),
        "date_posted": prop("datePosted"),
        "position_category": position.group(1) if position else None,
        "salary": salary or meta.get("list_salary"),
        "sections": sections,
        "full_text": full_text,
        "scraped_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-pages", type=int, default=500)
    ap.add_argument("--delay", type=float, default=1.0)
    ap.add_argument("--categories", nargs="+", default=DEFAULT_CATEGORIES)
    args = ap.parse_args()
    RAW.mkdir(parents=True, exist_ok=True)
    out_path = DATA / "offers.jsonl"
    done = set()
    if out_path.exists():
        done = {json.loads(l)["id"] for l in out_path.open() if l.strip()}

    offers = {}
    for cat in args.categories:
        for oid, meta in list_offer_ids(cat, args.max_pages, args.delay).items():
            if oid in offers:
                offers[oid]["categories"].append(cat)
            else:
                offers[oid] = meta
    # listing = what is online right now; offers missing here but present in offers.jsonl have expired
    (DATA / "listing.json").write_text(json.dumps({"listed_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
                                                   "categories": args.categories, "offers": offers},
                                                  ensure_ascii=False, indent=0))
    todo = [o for oid, o in offers.items() if oid not in done]
    print(f"{len(offers)} offers listed, {len(done)} already parsed, {len(todo)} to fetch")

    with out_path.open("a") as out:
        for i, meta in enumerate(todo, 1):
            raw = RAW / f"{meta['id']}.html.gz"
            if raw.exists():
                html = gzip.decompress(raw.read_bytes()).decode()
            else:
                html = get(meta["url"], args.delay)
                if not html:
                    continue
                raw.write_bytes(gzip.compress(html.encode()))
            out.write(json.dumps(parse_offer(html, meta), ensure_ascii=False) + "\n")
            out.flush()
            if i % 25 == 0:
                print(f"  {i}/{len(todo)} fetched")
    print("done")


if __name__ == "__main__":
    main()
