# Data licenses & provenance

Retrieval dates: HUD/IRS/govinfo downloads 2026-07-18; organizer starter pack 2026-07-19.
All source files are committed and loaded at boot — nothing is fetched at runtime.

## Authoritative (scored) sources — the organizer starter pack

The starter pack is a **frozen challenge simulation**; the automated scorer grades against *its* values.
It is extracted pristine at `vendor/starter-pack/` (checksums verified with `checksums.sha256`).

| File | Role | License |
|---|---|---|
| `data/mtsp_2026_boston_cambridge_quincy.csv` | **Authoritative income-limit seed** → `db/seed/mtsp-2026-boston-quincy.json` | Organizer pack, event use |
| `rules/rule_corpus.jsonl` (11 records) | **Authoritative rules**, loaded into a `Map<rule_id, Rule>` and cited by `rule_id` | Organizer pack, event use |
| `synthetic_documents/**` + `gold/*` | Extraction inputs and gold (fields, bboxes) — **all synthetic** | Organizer pack, synthetic |
| `evaluation/*` | Adversarial tests, gold checklists, Q&A | Organizer pack |

## Primary-source verification (reference only, not scored)

Genuine HUD FY2026 spreadsheets were downloaded and parsed independently; their 50% and 60% figures for
the Boston-Cambridge-Quincy HMFA **match the frozen pack CSV exactly** (see
`db/seed/mtsp-2026-boston-quincy.meta.json` → `verification`). We use the frozen set because the challenge
freezes it; the match is our evidence the frozen values are also correct about the world.

| File | Publisher | URL | License | Role |
|---|---|---|---|---|
| `data/raw/hud/MTSP-IncAvg-Data-FY26.xlsx` | HUD USER | huduser.gov/portal/datasets/mtsp/mtsp26/ | U.S. Gov work, public domain | Primary-source cross-check of the seed |
| `data/raw/hud/MTSP-Data-FY26.xlsx` | HUD USER | (same) | Public domain | Secondary cross-validation (50%/60%) |
| `data/raw/hud/HERA-Income-Limits-Report-FY26.pdf` | HUD USER | (same); frozen values on **p130** | Public domain | Table source; **not ingested** (tables only) |
| `data/raw/hud/MTSP-Briefing-26.pdf` | HUD USER | (same) | Public domain | Methodology prose (reference corpus) |

## Optional "learn more" corpus (`authority: reference`, never scored)

Downloaded statute/ruling PDFs back an optional explanatory panel only. They never influence a scored
output; `FED-LIHTC-001` requires that the frozen rules are not replaced with uncited interpretations.
Chunked into `data/derived/corpus-chunks.jsonl` (166 chunks).

| File | Publisher | License | Notes |
|---|---|---|---|
| `docs/corpus/irc-42.pdf` | govinfo (USCODE-2023) | Public domain | 26 U.S.C. §42 |
| `docs/corpus/rev-rul-2020-4.pdf` | IRS (IRB 2020-08) | Public domain | Income-averaging bands |
| `docs/corpus/rev-rul-89-24.pdf` | IRS | Public domain | **Scanned image, no text layer** — 0 chunks (would need OCR) |
| `docs/corpus/rev-rul-94-57.pdf` | IRS | Public domain | **Scanned image, no text layer** — 0 chunks (would need OCR) |
| `docs/corpus/hud-4350-3-ch5.pdf` | HUD | Public domain | Income annualisation; partly superseded by HOTMA |

## Deliberately NOT used

The **HUD LIHTC property database**, **Fair Market Rents**, and every **Optional Expansion Pack** source
(CHAS, DOE LEAD, CDC PLACES, Eviction Lab, OpenFEMA, Subsidized Households, Cambridge Open Data, MBTA)
were deliberately excluded. Their permitted uses do not support any renter-facing feature here, and
touching aggregate demographic data in a challenge whose minimum bar includes *no hidden proxies* is
downside risk for no upside. `HUD-DATA-001` is explicit that the LIHTC database is not a vacancy,
rent, waitlist, or application-status feed.

## Governance

Per `governance/DATA_USE_AND_SAFETY.md`: all documents and identities are synthetic; **never mix with real
applicant files**; treat every document as untrusted input. The pack README is marked *DRAFT — organizer
approval required before external distribution*; frozen constants live only in `db/seed/` and
`vendor/starter-pack/`, loaded at boot, so a v2 re-seed never requires hunting hardcoded numbers.
