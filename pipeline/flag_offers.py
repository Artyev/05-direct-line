"""Offer reality check: flag job offers that waste a junior's time, with evidence.

Reads  data/profesia/offers.jsonl, data/profesia/requirements.jsonl
Writes data/offer_flags.json   {offer_id: [flag, ...]} + summary  (consumed by the app)

Every flag is computed by code from the scraped snapshot (label: measured); the LLM only
provided the structured fields (seniority, years, skills with verified quotes) beforehand.
Thresholds come from the data itself (percentiles), not from hand-picked numbers.

Flags (severity):
  junior_requires_experience (warning) junior/graduate offer that asks for >= 2 years of practice
  requirement_overload       (warning) junior offer with more must-have skills than 90% of junior offers
  salary_vs_market           (info)    advertised minimum vs median of comparable offers (same role family
                                       and seniority, n >= 10); only reported below P25 or above P75
  reposted                   (info)    same title + employer + location published more than once
  via_agency                 (info)    published by a recruitment agency for an unnamed client
  unclear_requirements       (info)    IT offer that names no concrete technology at all
  multi_location             (info)    same title + employer in several cities (deduplicate in the UI)

Usage: python pipeline/flag_offers.py
"""
import json, re, statistics
from collections import Counter, defaultdict
from pathlib import Path

from analyze_market import FAMILIES, city_of, parse_salary

ROOT = Path(__file__).resolve().parent / "data"
DATA = ROOT / "profesia"
MIN_N = 10
JUNIOR = ("intern", "junior")


def pct_rank(values, x):
    return round(100 * sum(v < x for v in values) / len(values))


def norm_title(t):
    return re.sub(r"\s*\((m/ž|m/f|m/f/d|m/f/n|m/ž/x|all humans)\)\s*", " ", (t or "").lower()).strip()


def main():
    offers = {}
    for l in (DATA / "offers.jsonl").open():
        o = json.loads(l); offers[o["id"]] = o
    reqs = {}
    for l in (DATA / "requirements.jsonl").open():
        r = json.loads(l); reqs[r["id"]] = r

    rows = []
    for oid, r in reqs.items():
        o = offers.get(oid)
        if not o or not r.get("is_it_role") or r.get("country") != "SK":
            continue
        sal = parse_salary(o.get("salary"))
        must = sorted({s["name"] for s in r.get("skills") or [] if s.get("evidence_ok") and s.get("requirement") == "must"})
        rows.append({"id": oid, "o": o, "r": r, "must": must,
                     "junior": r.get("seniority") in JUNIOR or bool(r.get("graduate_friendly")),
                     "family": r.get("role_family") if r.get("role_family") in FAMILIES else "other",
                     "seniority": r.get("seniority") or "unspecified",
                     "salary_min": sal and sal[0], "city": city_of(o.get("location"))})

    flags = defaultdict(list)
    add = lambda oid, **f: flags[oid].append({"label": "measured", **f})

    # 1. junior label but experience required
    for x in rows:
        yrs = x["r"].get("min_years_experience")
        if x["junior"] and yrs and yrs >= 2:
            quote = x["o"]["sections"].get("Počet rokov praxe") or x["o"]["sections"].get("Prax na pozícii/v oblasti")
            add(x["id"], flag="junior_requires_experience", severity="warning",
                message=f"Marked as junior/graduate, but asks for {yrs:g}+ years of experience.",
                evidence=f"Počet rokov praxe: {quote}" if quote else f"min_years_experience={yrs:g} (from offer text)")

    # 2. requirement overload, threshold = P90 of must-have count among junior offers
    jun = [x for x in rows if x["junior"]]
    counts = sorted(len(x["must"]) for x in jun)
    p90 = counts[int(0.9 * (len(counts) - 1))] if counts else 99
    for x in jun:
        if len(x["must"]) > p90:
            add(x["id"], flag="requirement_overload", severity="warning",
                message=f"{len(x['must'])} must-have skills; 90% of junior offers ask for {p90} or fewer (n={len(jun)}).",
                evidence=", ".join(x["must"]))

    # 3. salary vs comparable offers (family + seniority bucket, fallback family)
    buckets = defaultdict(list)
    for x in rows:
        if x["salary_min"]:
            buckets[(x["family"], x["seniority"])].append(x["salary_min"])
            buckets[(x["family"], None)].append(x["salary_min"])
    for x in rows:
        if not x["salary_min"]:
            continue
        key = (x["family"], x["seniority"])
        if len(buckets[key]) < MIN_N:
            key = (x["family"], None)
        peers = buckets[key]
        if len(peers) < MIN_N:
            continue
        p = pct_rank(peers, x["salary_min"])
        if p < 25 or p > 75:
            med = statistics.median(peers)
            scope = f"{x['family']}" + (f", {x['seniority']}" if key[1] else "")
            add(x["id"], flag="salary_vs_market", severity="info",
                message=f"Advertised minimum {x['salary_min']:.0f} € is {'below' if p < 25 else 'above'} market: "
                        f"P{p} of comparable offers ({scope}, median {med:.0f} €, n={len(peers)}).",
                evidence=x["o"].get("salary"), percentile=p)

    # 4/7. reposts and multi-location duplicates
    groups = defaultdict(list)
    for x in rows:
        groups[(norm_title(x["o"]["title"]), x["o"].get("employer"))].append(x)
    for (title, emp), g in groups.items():
        if len(g) < 2:
            continue
        by_loc = defaultdict(list)
        for x in g:
            by_loc[x["o"].get("location")].append(x)
        for loc, same in by_loc.items():
            if len(same) > 1:
                dates = sorted({x["o"].get("date_posted") or "?" for x in same})
                for x in same:
                    add(x["id"], flag="reposted", severity="info",
                        message=f"Same position published {len(same)}× by this employer in the same place.",
                        evidence="published: " + ", ".join(dates), duplicates=[y["id"] for y in same if y is not x])
        if len(by_loc) > 1:
            cities = sorted({x["city"] if x["city"] != "Other" else (x["o"].get("location") or "?")[:40] for x in g})
            for x in g:
                add(x["id"], flag="multi_location", severity="info",
                    message=f"Same position offered in {len(by_loc)} locations — shown once.",
                    evidence="; ".join(cities), duplicates=[y["id"] for y in g if y is not x])

    # 5. agency
    for x in rows:
        sec = next((v for k, v in x["o"]["sections"].items() if k.startswith(("Spoločnosť, pre ktorú", "Společnost, pro kterou"))), None)
        if sec:
            add(x["id"], flag="via_agency", severity="info",
                message=f"Posted by {x['o'].get('employer')} on behalf of a client; the actual employer is described, not named.",
                evidence=sec[:200])

    # 6. no concrete technology
    for x in rows:
        if not any(s.get("evidence_ok") for s in x["r"].get("skills") or []):
            add(x["id"], flag="unclear_requirements", severity="info",
                message="The offer names no concrete technology — ask what you would actually work with.", evidence=None)

    by_flag = Counter(f["flag"] for fl in flags.values() for f in fl)
    jun_ids = {x["id"] for x in jun}
    jun_flag = Counter(f["flag"] for oid, fl in flags.items() if oid in jun_ids for f in fl)
    jun_warned = sum(1 for oid in jun_ids if any(f["severity"] == "warning" for f in flags.get(oid, [])))
    summary = {"it_offers": len(rows), "junior_offers": len(jun), "junior_must_p90": p90,
               "offers_flagged": len(flags), "by_flag": by_flag.most_common(),
               "junior_by_flag": jun_flag.most_common(), "junior_with_warning": jun_warned}
    (ROOT / "offer_flags.json").write_text(json.dumps({"summary": summary, "flags": flags}, ensure_ascii=False, indent=1))
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
