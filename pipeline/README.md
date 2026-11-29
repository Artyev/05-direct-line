# pipeline/ — Slovak IT job market snapshot (profesia.sk)

The offline Python pipeline behind `data/board_offers.json.gz`, the JobBoard seed and the app's market numbers
("Docker is in 31 % of junior offers → +N offers"). The web app never runs it: it only reads the committed seed.
Everything it writes goes to `pipeline/data/` (git-ignored: the raw HTML alone is ~57 MB).

| Step | Script | Output | Notes |
|---|---|---|---|
| 1. Scrape | `scrape_profesia.py` | `data/profesia/offers.jsonl`, `raw/*.html.gz`, `listing.json` | Public listings of 3 categories (IT, internship, technology), robots.txt-allowed URLs only (listing + offer pages; no search forms, no CV sending), 1 request/s, identifies itself, resumable. Contact persons, e-mails and phones are stripped. |
| 2. Extract | `extract_requirements.py` | `data/profesia/requirements.jsonl` | Perun `glm-5.3-flash` (reasoning low). Each skill carries a verbatim quote; code keeps it only when the quote is in the offer (`evidence_ok`). ~1.5k tokens/offer. |
| 3. Analyze | `analyze_market.py` | `data/market_stats.json`, `data/market_report.md` | Only verified skills counted; n + 95 % Wilson CI, slices n < 10 suppressed. Counts = **measured**; CZK/hourly salary conversion = **estimated**. |
| 4. Flags | `flag_offers.py` | `data/offer_flags.json` | Reality-check flags per offer with evidence ("junior but 2+ years", requirement overload, …). |
| 5. Export | `export_board_data.py` | `../data/board_offers.json.gz` | Seed for the app: IT offers in Slovakia only, contacts redacted again, verified skills only. |

```bash
cd pipeline
python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
cp .env.example .env               # PERUN_APP_KEY, needed by step 2 only
python scrape_profesia.py          # ~20 min for ~1300 offers (1 request/s)
python extract_requirements.py     # ~12 min at 6 workers, ~2.6M tokens (Perun limit ~120 requests/min)
python analyze_market.py
python flag_offers.py
python export_board_data.py        # -> ../data/board_offers.json.gz
```

Snapshot in the repository: scraped 28 Nov 2026 → 1 308 offers → 1 018 IT roles in Slovakia (210 junior-friendly),
11 425 verified skills, 665 offers flagged. Re-running steps 3–5 on that snapshot reproduces the committed seed exactly
(checked 29 Nov 2026; only the `exported` date changes).

`market_stats.json → offer_skills` maps every offer to its verified skills, so the app can compute per-user
"learn X → +N matching offers" without calling the LLM again.

Limitations: one portal, one snapshot date; offers that name no concrete technology yield no skills (the model is told
never to infer unstated skills); non-IT roles in the IT category and offers outside Slovakia are filtered out.
This is a one-off snapshot for reproducibility, not a crawler meant to run repeatedly.
