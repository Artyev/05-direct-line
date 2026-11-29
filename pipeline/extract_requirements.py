"""LLM pass: structured requirements for every scraped offer.

Reads  data/profesia/offers.jsonl
Writes data/profesia/requirements.jsonl  (one line per offer, resumable)

Model: glm-5.3-flash, reasoning_effort=low (best Slovak + verbatim evidence in our benchmark).
Every skill must carry a verbatim quote from the offer; code checks the quote really occurs
in the text (evidence_ok). Analysis counts only verified skills, so the stats are measured,
not invented by the model.

Usage: python pipeline/extract_requirements.py [--workers 6] [--limit N] [--model glm-5.3-flash]
"""
import argparse, json, re, sys, threading, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from perun import chat, extract_json

DATA = Path(__file__).resolve().parent / "data" / "profesia"
SKIP_SECTIONS = ("Stručná charakteristika", "Zamestnanecké výhody", "Počet zamestnancov",
                 "Informácie o výberovom konaní", "Predpokladaný termín", "Spoločnosť, pre ktorú",
                 "Zaměstnanecké výhody", "Stručná charakteristika společnosti", "Company", "Benefits")
PROMPT_VERSION = 1

SYSTEM = """You extract structured hiring requirements from Slovak/Czech/English job offers.
Return ONLY one JSON object, no prose. Be literal: never add a skill that is not written in the offer.
Schema:
{
  "is_it_role": true|false,            // false for non-IT jobs (buyer, civil engineer, sales, e-commerce marketing...)
  "role_family": "backend|frontend|fullstack|mobile|devops_cloud|data_ai_ml|qa_testing|security|sysadmin_network|it_support|erp_sap|embedded|analyst_pm|other",
  "seniority": "intern|junior|medior|senior|lead|unspecified",
  "graduate_friendly": true|false,     // explicitly suitable for graduates/students/juniors
  "min_years_experience": number|null,
  "country": "SK|CZ|other",
  "work_mode": "onsite|hybrid|remote|unknown",
  "skills": [                          // technical skills only: languages, frameworks, tools, databases, cloud, OS, protocols, methodologies (Scrum), certifications
    {"name": "canonical English name, e.g. Python, JavaScript, PostgreSQL, Kubernetes, Microsoft Azure, Git, Linux, SAP ABAP, Scrum",
     "category": "programming_language|framework_library|database|cloud|devops_tool|os|networking|security|data_ai|erp|testing|methodology|other",
     "requirement": "must|nice",       // nice = výhodou / plus / nice to have / is an advantage / je výhodou
     "evidence": "short verbatim quote (max 120 chars) copied exactly from the offer text"}
  ],
  "spoken_languages": [{"language": "English", "level": "A1..C2 or null", "requirement": "must|nice"}]
}
Rules: one entry per distinct skill (split "Java/Kotlin" into two). Generic words like "IT", "počítač", "MS Office basics" go only if explicitly required; MS Office -> name "Microsoft Office". If the offer lists nothing technical, return an empty skills list."""


def offer_text(o):
    parts = [f"Title: {o.get('title')}", f"Employer: {o.get('employer')}", f"Location: {o.get('location')}",
             f"Salary: {o.get('salary')}", f"Employment: {o.get('employment_type')}"]
    secs = {k: v for k, v in (o.get("sections") or {}).items() if not k.startswith(SKIP_SECTIONS)}
    body = "\n\n".join(f"## {k}\n{v}" for k, v in secs.items())
    if len(body) < 600:  # company-branded template: use cleaned page text
        body = o.get("full_text") or body
    return "\n".join(parts) + "\n\n" + body[:9000]


def norm(s):
    return re.sub(r"\W+", " ", (s or "").lower()).strip()


def process(o, model):
    text = offer_text(o)
    r = chat([{"role": "system", "content": SYSTEM}, {"role": "user", "content": text}], model=model)
    try:
        data = extract_json(r["content"])
    except Exception:  # one repair attempt
        r2 = chat([{"role": "system", "content": SYSTEM}, {"role": "user", "content": text},
                   {"role": "assistant", "content": r["content"]},
                   {"role": "user", "content": "That was not valid JSON. Return ONLY the JSON object."}], model=model)
        data = extract_json(r2["content"])
        r["usage"] = {k: r["usage"].get(k, 0) + r2["usage"].get(k, 0) for k in ("prompt_tokens", "completion_tokens", "total_tokens")}
    haystack = norm(text)
    for s in data.get("skills") or []:
        s["evidence_ok"] = bool(s.get("evidence")) and norm(s["evidence"]) in haystack
    return {"id": o["id"], "model": model, "prompt_version": PROMPT_VERSION, "usage": r["usage"],
            "seconds": r["seconds"], **data}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--model", default="glm-5.3-flash")
    args = ap.parse_args()

    out_path = DATA / "requirements.jsonl"
    done = {json.loads(l)["id"] for l in out_path.open()} if out_path.exists() else set()
    seen, offers = set(), []
    for line in (DATA / "offers.jsonl").open():
        o = json.loads(line)
        if o["id"] not in done and o["id"] not in seen:
            seen.add(o["id"]); offers.append(o)
    if args.limit:
        offers = offers[: args.limit]
    print(f"{len(done)} done, {len(offers)} to process with {args.model} x{args.workers}")

    lock, tokens, n, t0 = threading.Lock(), 0, 0, time.time()
    with out_path.open("a") as out, ThreadPoolExecutor(args.workers) as ex:
        futs = {ex.submit(process, o, args.model): o["id"] for o in offers}
        for f in as_completed(futs):
            try:
                res = f.result()
            except Exception as e:
                print(f"  FAIL {futs[f]}: {e}", file=sys.stderr)
                continue
            with lock:
                out.write(json.dumps(res, ensure_ascii=False) + "\n"); out.flush()
                n += 1; tokens += res["usage"].get("total_tokens", 0)
                if n % 10 == 0 or n == len(offers):
                    rate = n / (time.time() - t0)
                    print(f"  {n}/{len(offers)}  {tokens:,} tokens  {rate*60:.1f} offers/min  "
                          f"eta {(len(offers)-n)/max(rate,1e-9)/60:.0f} min")
    print("done")


if __name__ == "__main__":
    main()
