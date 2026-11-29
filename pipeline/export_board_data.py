"""Export the JobBoard seed file into the direct-line repo.

Reads  data/profesia/offers.jsonl, data/profesia/requirements.jsonl, data/offer_flags.json
Writes ../data/board_offers.json.gz, the repository's committed seed  (or --out PATH)

The web app (direct-line/web) builds its SQLite database from this file on first start,
so running the portal needs no Python. Only IT offers in Slovakia are exported; recruiter
contact sections, e-mails, phone numbers and contact-person lines are removed (redact()); only skills with a verified quote are kept.

Usage: python export_board_data.py [--out PATH]
"""
import argparse, gzip, json, re
from datetime import date
from pathlib import Path

from analyze_market import FAMILIES, canon, city_of, parse_salary, snapshot_date

HERE = Path(__file__).resolve().parent

# Personal data of recruiters must not leave the pipeline (the seed file is committed to a public repo).
CONTACT_SECTIONS = ("Kontakt", "Contact", "Kapcsolat", "Kontaktní", "Kontaktná")
_UPPER = "A-ZÁČĎÉÍĽĹŇÓÔŔŠŤÚÝŽ"
_LOWER = "a-záäčďéíĺľňóôŕšťúýž"
_NAME = rf"[{_UPPER}][{_LOWER}]+\s+[{_UPPER}][{_LOWER}]+"  # "Firstname Surname"

EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
# international (+421 / 00421 ...) or Slovak/Czech national numbers (0905 123 456, 02/1234 5678, 0800 ...);
# a leading 0 followed by 0 or 1 is excluded so salaries like "2 000 - 2 500" stay intact
PHONE_RE = re.compile(r"(\+|00)\d{3}[\d /.-]{6,}\d|\b0[2-9]\d{1,2}[ /.-]?\d{2,4}[ /.-]?\d{2,3}[ /.-]?\d{0,3}\b")
# a contact label alone on its line or followed by ":" (+ the next line, where the name often is);
# "Contact centre knowledge" in a requirement list is not a label and stays
CONTACT_LINE_RE = re.compile(
    r"^[ \t]*(Kontaktn[áaí] osoba|Contact person|Contact|Kontakt|Kapcsolattartó|Kapcsolat)[ \t]*(:[^\n]*)?$(\n[^\n]{0,80})?",
    re.I | re.M)
# a name alone on its line directly above a recruiter/HR title or a contact line ("Michaela X" / "Recruiter", "E-mail:")
RECRUITER_NAME_RE = re.compile(
    rf"^[ \t]*{_NAME}[ \t]*$(?=\n[ \t]*(Senior |Junior |IT )?(Recruiter|Talent|HR |Human Resources|Personalist|Náborov|Personálny|E-?mail|Tel|Phone|Mobil)[^\n]*$)",
    re.M)
# "Mgr. Brano Mesaros"
TITLED_NAME_RE = re.compile(rf"\b(Mgr|Ing|Bc|PhDr|JUDr|MUDr|RNDr|PaedDr)\.\s*[{_UPPER}][\w{_LOWER}]+(\s+[{_UPPER}][\w{_LOWER}]+)+")
# "contact Michaela Cochard", "kontaktujte pani Janu Novákovú" inside a sentence
CONTACT_NAME_RE = re.compile(
    rf"\b(contact|reach out to|kontaktujte|kontaktovať|napíšte|volajte)\s+((pani|pán|p\.|Mrs?\.?|Ms\.?)\s+)?{_NAME}")

def redact(text):
    """Remove e-mails, phone numbers and 'contact person: ...' lines from offer text."""
    if not text:
        return text
    text = CONTACT_LINE_RE.sub("[contact removed]", text)
    text = RECRUITER_NAME_RE.sub("[name removed]", text)
    text = TITLED_NAME_RE.sub("[name removed]", text)
    text = CONTACT_NAME_RE.sub(lambda m: f"{m.group(1)} [name removed]", text)
    text = EMAIL_RE.sub("[e-mail removed]", text)
    return PHONE_RE.sub("[phone removed]", text)


DATA = HERE / "data" / "profesia"
DEFAULT_OUT = HERE.parent / "data" / "board_offers.json.gz"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = ap.parse_args()

    offers = {}
    for l in (DATA / "offers.jsonl").open():
        o = json.loads(l); offers[o["id"]] = o
    reqs = {}
    for l in (DATA / "requirements.jsonl").open():
        r = json.loads(l); reqs[r["id"]] = r
    flags_path = HERE / "data" / "offer_flags.json"
    flags = json.loads(flags_path.read_text())["flags"] if flags_path.exists() else {}

    rows = []
    for oid, r in reqs.items():
        o = offers.get(oid)
        if not o or not r.get("is_it_role") or r.get("country") != "SK":
            continue
        sal = parse_salary(o.get("salary"))
        sections = {k: redact(v) for k, v in (o.get("sections") or {}).items() if not k.startswith(CONTACT_SECTIONS)}
        rows.append({
            "id": oid,
            "title": o.get("title"),
            "employer": o.get("employer"),
            "location": o.get("location"),
            "city": city_of(o.get("location")),
            "salary_text": o.get("salary"),
            "salary_min_eur": sal and round(sal[0], 2),
            "employment_type": o.get("employment_type"),
            "date_posted": o.get("date_posted"),
            "position_category": o.get("position_category"),
            "source_url": o.get("url"),
            "sections": sections,
            # company-branded templates have no sections -> cleaned page text instead
            "description_text": redact(o.get("full_text")) if len(sections) < 2 else None,
            "family": r.get("role_family") if r.get("role_family") in FAMILIES else "other",
            "seniority": r.get("seniority"),
            "junior": bool(r.get("seniority") in ("intern", "junior") or r.get("graduate_friendly")),
            "work_mode": r.get("work_mode"),
            "skills": [{"name": canon(s.get("name")), "requirement": s.get("requirement"), "evidence": redact(s.get("evidence"))}
                       for s in r.get("skills") or [] if s.get("evidence_ok")],
            "languages": r.get("spoken_languages") or [],
            "flags": flags.get(oid, []),
        })
    rows.sort(key=lambda x: (x["date_posted"] or "", x["id"]), reverse=True)
    payload = {"source": "profesia.sk, public listings (IT, internship-staz, technika-rozvoj)",
               "snapshot_date": snapshot_date(), "exported": str(date.today()), "offers": rows}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(gzip.compress(json.dumps(payload, ensure_ascii=False).encode(), 9))
    print(f"{args.out}: {len(rows)} offers, {args.out.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
