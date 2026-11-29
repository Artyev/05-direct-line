"""Aggregate verified requirements into market statistics for the Slovak IT job market.

Reads  data/profesia/offers.jsonl + data/profesia/requirements.jsonl
Writes data/market_stats.json   (consumed by the app: gap analysis, "learn X -> +N offers")
       data/market_report.md    (human-readable summary for the team / pitch)

Only skills whose evidence quote was found verbatim in the offer are counted (evidence_ok).
All numbers here are MEASURED on the scraped snapshot (date in the output), except salary
conversions (CZK->EUR, hourly->monthly), which are ESTIMATED and labelled as such.

Usage: python pipeline/analyze_market.py
"""
import json, re, statistics
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "data"
DATA = ROOT / "profesia"


def snapshot_date():
    """Date the listings were scraped (data/profesia/listing.json), so re-running the analysis keeps it."""
    listing = DATA / "listing.json"
    if listing.is_file():
        listed_at = json.loads(listing.read_text()).get("listed_at", "")
        if listed_at:
            return listed_at[:10]
    return str(date.today())

ALIASES = {
    "js": "JavaScript", "javascript": "JavaScript", "ts": "TypeScript", "typescript": "TypeScript",
    "node": "Node.js", "nodejs": "Node.js", "node.js": "Node.js", "react.js": "React", "reactjs": "React",
    "vue": "Vue.js", "vuejs": "Vue.js", "angularjs": "Angular", "postgres": "PostgreSQL", "postgresql": "PostgreSQL",
    "ms sql": "Microsoft SQL Server", "mssql": "Microsoft SQL Server", "sql server": "Microsoft SQL Server",
    "microsoft sql server": "Microsoft SQL Server", "k8s": "Kubernetes", "aws": "AWS", "amazon web services": "AWS",
    "azure": "Microsoft Azure", "microsoft azure": "Microsoft Azure", "gcp": "Google Cloud", "google cloud platform": "Google Cloud",
    "c#": "C#", "c sharp": "C#", ".net": ".NET", "dotnet": ".NET", ".net core": ".NET", "asp.net": "ASP.NET",
    "golang": "Go", "ci/cd": "CI/CD", "cicd": "CI/CD", "rest": "REST API", "rest api": "REST API", "restful api": "REST API",
    "restful apis": "REST API", "rest apis": "REST API", "ms office": "Microsoft Office", "office 365": "Microsoft 365",
    "o365": "Microsoft 365", "m365": "Microsoft 365", "ad": "Active Directory", "springboot": "Spring Boot",
    "spring boot": "Spring Boot", "github actions": "GitHub Actions", "llm": "LLM", "large language models": "LLM",
    "large language models (llm)": "LLM", "machine learning": "Machine Learning", "ml": "Machine Learning",
    "windows": "Microsoft Windows", "microsoft windows": "Microsoft Windows", "windows 10": "Microsoft Windows",
    "windows 11": "Microsoft Windows", "microsoft windows server": "Windows Server", "agile methodologies": "Agile",
    "agile methodology": "Agile", "microsoft office 365": "Microsoft 365", "gitlab ci": "GitLab CI/CD",
    "computer networking": "Networking", "computer networks": "Networking", "network": "Networking",
    "microsoft azure devops": "Azure DevOps", "microsoft .net": ".NET", ".net framework": ".NET",
    "microsoft power bi": "Power BI", "power platform": "Microsoft Power Platform", "ai tools": "AI tools",
    "genai/llm": "LLM", "generative ai": "Generative AI", "red hat enterprise linux": "RHEL",
    "power bi": "Power BI", "powerbi": "Power BI", "tcp/ip": "TCP/IP", "ms excel": "Microsoft Excel", "excel": "Microsoft Excel",
}
CITIES = {
    "Bratislava": ["bratislava", "petržalka", "ružinov", "staré mesto", "nové mesto", "karlova ves", "dúbravka",
                   "rača", "vrakuňa", "podunajské biskupice", "lamač", "devínska", "záhorská bystrica", "jarovce", "rusovce", "čunovo", "vajnory"],
    "Košice": ["košice"], "Žilina": ["žilina"], "Banská Bystrica": ["banská bystrica"], "Nitra": ["nitra"],
    "Prešov": ["prešov"], "Trnava": ["trnava"], "Trenčín": ["trenčín"], "Martin": ["martin"], "Poprad": ["poprad"],
}
FAMILIES = {"backend", "frontend", "fullstack", "mobile", "devops_cloud", "data_ai_ml", "qa_testing", "security",
            "sysadmin_network", "it_support", "erp_sap", "embedded", "analyst_pm", "other"}
CZK_PER_EUR = 25.0          # ESTIMATED fixed rate for the snapshot
HOURS_PER_MONTH = 168        # ESTIMATED full-time month
MIN_N = 10                   # slices with fewer offers are not reported (too noisy)
MIN_SALARY_N = 5             # median salary only from >= 5 offers


def wilson(k, n, z=1.96):
    """95% Wilson confidence interval for a share k/n -> [lo, hi]."""
    if n == 0:
        return None
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * ((p * (1 - p) / n + z * z / (4 * n * n)) ** 0.5) / d
    return [round(max(0, c - h), 4), round(min(1, c + h), 4)]


def canon(name):
    n = re.sub(r"\s+", " ", (name or "").strip())
    return ALIASES.get(n.lower(), n)


def city_of(loc):
    l = (loc or "").lower()
    for city, keys in CITIES.items():
        if any(k in l for k in keys):
            return city
    return "Other"


def parse_salary(s):
    """'Od 1 500 EUR/mesiac' / '2 000 - 2 500 EUR/mesiac' / 'Od 90 000 Kč/měsíc' -> (min, max, estimated?) EUR/month."""
    if not s:
        return None
    t = s.replace("\xa0", " ")
    nums = [float(x.replace(" ", "").replace(",", ".")) for x in re.findall(r"\d[\d ]*(?:,\d+)?", t)]
    if not nums:
        return None
    lo, hi = nums[0], (nums[1] if len(nums) > 1 else None)
    est = False
    if re.search(r"kč|czk", t, re.I):
        lo, hi, est = lo / CZK_PER_EUR, hi and hi / CZK_PER_EUR, True
    if re.search(r"hod|hour|/h\b", t, re.I):
        lo, hi, est = lo * HOURS_PER_MONTH, hi and hi * HOURS_PER_MONTH, True
    elif re.search(r"rok|year", t, re.I):
        lo, hi, est = lo / 12, hi and hi / 12, True
    if lo < 300 or lo > 30000:  # nonsense / not a monthly wage
        return None
    return lo, hi, est


def city_counts(rows):
    c = Counter(x["city"] for x in rows)
    out = [(k, v) for k, v in c.most_common() if v >= MIN_N and k != "Other"]
    out.append(("Other / n<10", sum(v for k, v in c.items() if v < MIN_N or k == "Other")))
    return out


def pct_ci(share, ci):
    return f"{share:.0%} [{ci[0]:.0%}–{ci[1]:.0%}]" if share is not None and ci else "–"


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
        if not o:
            continue
        sal = parse_salary(o.get("salary"))
        skills = {}
        for s in r.get("skills") or []:
            if not s.get("evidence_ok"):
                continue
            n = canon(s.get("name"))
            prev = skills.get(n)
            if prev != "must":  # must wins over nice
                skills[n] = s.get("requirement", "must")
        rows.append({"id": oid, "it": bool(r.get("is_it_role")), "country": r.get("country", "SK"),
                     "family": r.get("role_family") if r.get("role_family") in FAMILIES else "other", "seniority": r.get("seniority", "unspecified"),
                     "junior": r.get("seniority") in ("intern", "junior") or bool(r.get("graduate_friendly")),
                     "work_mode": r.get("work_mode", "unknown"), "city": city_of(o.get("location")),
                     "salary_min": sal and sal[0], "salary_est": bool(sal and sal[2]),
                     "skills": skills, "categories": {canon(s.get("name")): s.get("category") for s in r.get("skills") or []},
                     "langs": r.get("spoken_languages") or []})

    it = [x for x in rows if x["it"] and x["country"] == "SK"]
    junior = [x for x in it if x["junior"]]
    N, NJ = len(it), len(junior)

    per = defaultdict(lambda: {"offers": 0, "must": 0, "nice": 0, "junior": 0, "families": Counter(),
                               "cities": Counter(), "salaries": [], "category": None})
    for x in it:
        for n, req in x["skills"].items():
            p = per[n]
            p["offers"] += 1; p[req] += 1; p["junior"] += x["junior"]
            p["families"][x["family"]] += 1; p["cities"][x["city"]] += 1
            p["category"] = p["category"] or x["categories"].get(n)
            if x["salary_min"]:
                p["salaries"].append(x["salary_min"])
    all_sal = [x["salary_min"] for x in it if x["salary_min"]]
    med_all = statistics.median(all_sal) if all_sal else None

    skills_out = []
    for n, p in per.items():
        if p["offers"] < 2:
            continue
        med = statistics.median(p["salaries"]) if len(p["salaries"]) >= MIN_SALARY_N else None
        # "how much to learn": weighted demand, must counts fully, nice counts half; junior demand weighted up
        priority = (p["must"] + 0.5 * p["nice"]) / max(N, 1) + (p["junior"] / max(NJ, 1))
        skills_out.append({
            "skill": n, "category": p["category"], "offers": p["offers"],
            "share_it": round(p["offers"] / N, 4) if N else 0, "share_it_ci95": wilson(p["offers"], N), "n_it": N,
            "must": p["must"], "nice": p["nice"],
            "junior_offers": p["junior"],
            "share_junior": round(p["junior"] / NJ, 4) if NJ >= MIN_N else None,
            "share_junior_ci95": wilson(p["junior"], NJ) if NJ >= MIN_N else None, "n_junior": NJ,
            "median_salary_min_eur": med and round(med), "salary_n": len(p["salaries"]),
            "salary_premium_vs_market": med and med_all and round(med / med_all - 1, 3),
            "top_role_families": p["families"].most_common(3), "top_cities": p["cities"].most_common(3),
            "priority_score": round(priority, 4),
        })
    skills_out.sort(key=lambda s: -s["priority_score"])

    by_family = {}
    for fam in sorted({x["family"] for x in it}):
        sub = [x for x in it if x["family"] == fam]
        if len(sub) < MIN_N:
            by_family.setdefault("_suppressed_n_lt_10", []).append([fam, len(sub)])
            continue
        c = Counter(n for x in sub for n in x["skills"])
        by_family[fam] = {"offers": len(sub), "top_skills": [(n, k, round(k / len(sub), 3)) for n, k in c.most_common(15) if k >= 2]}

    lang = Counter((l.get("language"), l.get("requirement")) for x in it for l in x["langs"])
    stats = {
        "source": "profesia.sk, category informacne-technologie (public listings)",
        "snapshot_date": snapshot_date(),
        "labels": {"counts": "measured", "salary_conversions_czk_hourly_yearly": "estimated",
                   "priority_score": "computed heuristic: (must + 0.5*nice)/N_it + junior_offers/N_junior"},
        "totals": {"scraped": len(offers), "analyzed": len(rows), "it_roles_sk": N, "non_it_filtered": sum(not x["it"] for x in rows),
                   "non_sk": sum(x["it"] and x["country"] != "SK" for x in rows), "junior_or_graduate": NJ,
                   "with_salary": len(all_sal), "median_salary_min_eur": med_all and round(med_all)},
        "families": Counter(x["family"] for x in it).most_common(),
        "seniority": Counter(x["seniority"] for x in it).most_common(),
        "work_mode": Counter(x["work_mode"] for x in it).most_common(),
        "cities": city_counts(it),
        "min_n_reported": MIN_N,
        "spoken_languages": [{"language": k[0], "requirement": k[1], "offers": v} for k, v in lang.most_common(10)],
        "skills": skills_out,
        "by_family": by_family,
        "offer_skills": {x["id"]: x["skills"] for x in it},  # lets the app compute "+N offers if you learn X" per user
    }
    (ROOT / "market_stats.json").write_text(json.dumps(stats, ensure_ascii=False, indent=1))

    md = [f"# Slovak IT job market — profesia.sk snapshot {stats['snapshot_date']}", "",
          f"Scraped {len(offers)} offers (categories: IT, internships, R&D); {N} are IT roles in Slovakia "
          f"({stats['totals']['non_it_filtered']} non-IT and {stats['totals']['non_sk']} non-SK removed). "
          f"{NJ} are junior/graduate-friendly. Median advertised minimum salary: {med_all and round(med_all)} EUR/month "
          f"({len(all_sal)} offers with salary). Counts are **measured**; CZK/hourly conversions are **estimated**.", "",
          "## Top 30 skills by learning priority", "",
          f"Shares with 95% Wilson CI. IT n={N}, junior n={NJ}. Salary median shown only when n≥{MIN_SALARY_N}.", "",
          f"| # | Skill | Offers (n) | % of IT offers (n={N}) | Must | Nice | Junior offers | % of junior offers (n={NJ}) | Median min salary (n) |",
          "|---|---|---|---|---|---|---|---|---|"]
    for i, s in enumerate(skills_out[:30], 1):
        sal = f"{s['median_salary_min_eur']} ({s['salary_n']})" if s["median_salary_min_eur"] else f"– ({s['salary_n']})"
        md.append(f"| {i} | {s['skill']} | {s['offers']} | {pct_ci(s['share_it'], s['share_it_ci95'])} | {s['must']} | {s['nice']} | "
                  f"{s['junior_offers']} | {pct_ci(s['share_junior'], s['share_junior_ci95'])} | {sal} |")
    md += ["", "## Role families", ""] + [f"- {f}: {k}" for f, k in stats["families"]]
    md += ["", "## Cities", ""] + [f"- {c}: {k}" for c, k in stats["cities"]]
    md += ["", "## Spoken languages", ""] + [f"- {l['language']} ({l['requirement']}): {l['offers']}" for l in stats["spoken_languages"]]
    md += ["", "## Top skills per role family", ""]
    for fam, d in by_family.items():
        if fam.startswith("_"):
            md.append(f"- suppressed (n<{MIN_N}): " + ", ".join(f"{f} ({k})" for f, k in d)); continue
        md.append(f"- **{fam}** (n={d['offers']}): " + ", ".join(f"{n} {p:.0%}" for n, _, p in d["top_skills"][:8]))
    (ROOT / "market_report.md").write_text("\n".join(md) + "\n")
    print("\n".join(md[:40]))


if __name__ == "__main__":
    main()
