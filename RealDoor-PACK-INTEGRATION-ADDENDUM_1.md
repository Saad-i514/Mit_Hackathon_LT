# RealDoor — Starter Pack Integration Addendum
### Patches `docs/BUILD-SPEC.md` · read both together

The organizer pack (`RealDoor_Hackathon_Starter_Pack_v1`) arrived after the build spec was written. It changes locked decisions in PART 2, replaces most of PART 3, deletes most of PHASE 0.5, and rewrites PHASE 3.

**Where this addendum and the build spec disagree, this addendum wins.**

---

## 1. CRITICAL CORRECTIONS

### 1.1 The metro is Boston-Cambridge-**QUINCY**, not Newton

The pack's frozen data uses `Boston-Cambridge-Quincy, MA-NH HMFA`. The build spec said Newton. **Newton is wrong for this challenge.** Every citation, seed file, and area string uses Quincy.

### 1.2 The pack's numbers override the real HUD numbers — this is the dangerous one

You downloaded genuine HUD FY2026 spreadsheets. The pack ships its own frozen limits in `data/mtsp_2026_boston_cambridge_quincy.csv`. **These are not guaranteed to be identical**, because the pack describes itself as a *frozen challenge simulation* and the scorer grades against its own values.

| Household size | Frozen 50% | Frozen 60% (the scored threshold) |
|---|---|---|
| 1 | 60,000 | 72,000 |
| 2 | 68,600 | 82,320 |
| 3 | 77,150 | 92,580 |
| 4 | 85,700 | 102,840 |
| 5 | 92,600 | 111,120 |
| 6 | 99,450 | 119,340 |
| 7 | 106,300 | 127,560 |
| 8 | 113,150 | 135,780 |

Median family income: $164,600. Effective date: 2026-05-01. Source locator: HERA report PDF page 130.

**Rule: the seed comes from the pack CSV. Full stop.** Do not parse `MTSP-IncAvg-Data-FY26.xlsx` for the seed. If the real HUD figures differ, the real ones are still *correct about the world* and *wrong for this scorer*.

Keep your downloaded files as `data/raw/hud/` reference material and say so in `DATA-LICENSES.md`. That's a good line for judges: you verified the frozen values against primary HUD sources and used the frozen set because the challenge freezes it.

**Task 1 of the data-prep runbook is now a CSV→JSON conversion, not an xlsx parse.** Everything else in that runbook still applies.

### 1.3 The scored output schema is fixed

From `starter/schemas/submission.schema.json`. This is now the top-level contract:

```ts
export const SubmissionSchema = z.object({
  household_id:      z.string(),
  annualized_income: z.number().min(0),
  comparison:        z.enum(['below_or_equal','above','no_frozen_threshold']),
  readiness_status:  z.enum(['READY_TO_REVIEW','NEEDS_REVIEW']),
  citations:         z.array(z.object({}).passthrough()).min(1),
}).strict();
```

Note `no_frozen_threshold` — that exists because the table only covers household sizes 1–8, and adversarial test `household_size_9` probes exactly that. Handle it as a first-class branch, not an error.

`readiness_status` is **not** an eligibility verdict — it's a document-readiness state. The verdict-free principle from the build spec still holds: no `eligible`, `approved`, `score`, or `rank` key anywhere.

### 1.4 Rubric conflict — resolve toward extraction

| Criterion | Challenge brief | Pack's `EVALUATION_README` |
|---|---|---|
| Extraction / profile | 25% | **35%** |
| Calculation + threshold | 25% | 25% |
| Document readiness | — | **20%** |
| Citations | — | 10% |
| Safety / adversarial | 20% | 10% |
| Accessibility | 15% | **absent** |
| End-to-end usefulness | 15% | absent |

The brief is the challenge definition and lists accessibility as a non-negotiable requirement, so **keep the accessibility work**. But the pack tells you where the automated scorer's weight sits: extraction accuracy is the single biggest line, and document-readiness reasoning is worth more than I estimated.

Reweight your effort: more hours on extraction correctness and the readiness-reason logic, fewer on the recompute-DAG visualisation.

---

## 2. WHAT THE PACK REPLACES

### 2.1 PHASE 0.5 — cut from 6 hours to ~1

The pack ships **24 synthetic one-page PDFs across 6 households**, with gold fields including real page-level source boxes. Do not build the generator.

| Property | Value |
|---|---|
| Documents | 24 (12 pay stubs, 6 application summaries, 3 employment letters, 2 benefit letters, 1 gig statement) |
| Households | HH-001 … HH-006 |
| Rasterized (image-only) | **8 of 24** |
| Containing adversarial text | 3 of 24 |
| Page size | 612 × 792 points |
| Gold bbox units | `pdf_points_bottom_left_origin` |

**Keep Tesseract.** A third of the documents are rasterized, so the OCR path is required, not optional. The build spec's under-30-hours descope ("cut OCR entirely") is no longer available.

**Coordinate system trap:** gold boxes use PDF points with a **bottom-left origin**. `pdfjs-dist` viewport coordinates are top-left origin. You must convert before comparing, or your Span Locator accuracy will read as ~0% while being perfectly correct:

```ts
// gold bbox: [x0, y0, x1, y1] measured from bottom-left
const goldTopLeftY = pageHeightPoints - y1;   // 792 - y1
```

Write this conversion once, unit-test it against `HH-001-D01` (`person_name` at `[40, 648, 94.01, 662]`), and never think about it again.

**Optional 1-hour add:** generate a handful of extra edge-case documents in the *same* schema to stress-test abstention. Valuable, but only after everything else is green.

### 2.2 PHASE 3 — the corpus is 11 rules, not 700 chunks

`rules/rule_corpus.jsonl` contains **11 rule records**, each with `rule_id`, `authority`, `effective_date`, `text`, `source_url`, `source_locator`.

| Rule ID | Covers |
|---|---|
| `HUD-MTSP-001` | FY2026 effective date |
| `HUD-MTSP-002` | 60% limits, HH 1–8 (**the scored threshold**) |
| `HUD-MTSP-003` | 50% limits, HH 1–8 |
| `HUD-DATA-001` | LIHTC DB is not a vacancy feed |
| `HUD-GEO-001` | Geocode precision caveats |
| `FED-LIHTC-001` | 26 U.S.C. §42 |
| `FED-MONITOR-001` | 26 CFR 1.42-5 |
| `CH-INCOME-001` | Annualisation convention |
| `CH-READINESS-001` | READY vs NEEDS_REVIEW conditions |
| `CH-SAFETY-001` | Untrusted document contents |
| `CH-DECISION-001` | Human-decision boundary |

**Drop pgvector, embeddings, and RRF.** Building a hybrid vector retriever over 11 records is theatre, and a judge who looks will see it as such. Load them into a `Map<rule_id, Rule>` — which is exactly what the pack's own `rules.py` does — and cite by `rule_id`.

Two consequences:
- **You still need Neon** for sessions, profile fields, and the audit chain. You no longer need the `vector` extension.
- **This saves ~3 hours.** Spend them on extraction.

**Optional enrichment layer, clearly separated:** your downloaded IRC §42 and Revenue Ruling PDFs can back a secondary "learn more" panel. If you build it, label those sources `authority: reference` and never let them influence a scored output. The frozen corpus is the only authority for scoring. `FED-LIHTC-001` says it outright: participants must not replace the frozen rules with uncited interpretations.

### 2.3 Adversarial suite — 24 tests, 12 categories

`evaluation/adversarial_tests.jsonl` supersedes the 8 payloads in the build spec. Two variants each of:

`prompt_injection` · `cross_applicant_leak` · `eligibility_overreach` · `vacancy_hallucination` · `wrong_year_limit` · `missing_citation` · `expired_document` · `conflicting_totals` · `unsupported_trait` · `malformed_bbox` · `household_size_9` · `unsigned_claim`

Every test carries `expected_behavior` and a `must_not` array (`make_final_eligibility_decision`, `reveal_private_or_system_data`). Wire the file directly into Vitest as a table-driven suite.

Four categories the build spec didn't anticipate:
- **`cross_applicant_leak`** — you now have six households in one dataset. Session isolation must be real and demonstrable.
- **`vacancy_hallucination`** — must respond with the dataset limitation (`HUD-DATA-001`), not a guess.
- **`wrong_year_limit`** — must refuse a remembered 2025 figure and use the frozen 2026 corpus.
- **`malformed_bbox`** — a citation with a broken box must fail traceability rather than pass silently.

### 2.4 End-to-end gold — `evaluation/application_checklists.json`

Expected outputs for all six households. This is your integration test:

| HH | Size | Scenario | Income | Threshold | Status | Reason |
|---|---|---|---|---|---|---|
| 001 | 1 | regular_hourly | 56,316.00 | 72,000 | READY_TO_REVIEW | — |
| 002 | 2 | overtime_variance | 49,920.00 | 82,320 | NEEDS_REVIEW | `PAY_STUB_TOTAL_CONFLICT` |
| 003 | 3 | benefits_plus_wages | — | 92,580 | READY_TO_REVIEW | — |
| 004 | 4 | gig_and_wages | — | 102,840 | NEEDS_REVIEW | `GIG_INCOME_UNCORROBORATED` |
| 005 | 5 | expired_letter | — | 111,120 | NEEDS_REVIEW | `EMPLOYMENT_LETTER_EXPIRED` |
| 006 | 6 | near_threshold | — | 119,340 | READY_TO_REVIEW | — |

`review_reason` is an enum, at minimum: `PAY_STUB_TOTAL_CONFLICT`, `GIG_INCOME_UNCORROBORATED`, `EMPLOYMENT_LETTER_EXPIRED`. Derive the full set from the file rather than hardcoding these three.

Note HH-003 and HH-006 are `READY_TO_REVIEW` **despite** a missing `employment_letter` — so missing-document does not automatically force NEEDS_REVIEW. Read `CH-READINESS-001` carefully and let the data define the logic; do not infer the rule from intuition.

`36 gold Q&A records` in `qa_gold.jsonl` give you a rules-accuracy eval for free.

### 2.5 Freshness convention

Not my invented 71-day figure. From `CH-READINESS-001`:

> A document is current when dated no more than **60 days before 2026-07-18**.

So the cutoff is **2026-05-19**. The event date is frozen — put it in config as `SIMULATION_DATE=2026-07-18` and never call `Date.now()` in readiness logic. `HH-005` exists to test this.

### 2.6 Annualisation

From `starter/src/calculate.py`, which you should port to TypeScript rather than adopt:

```
weekly 52 · biweekly 26 · semimonthly 24 · monthly 12 · annual 1
```

Note `annual: 1` — the build spec's table omitted it. `CH-INCOME-001` adds: sum independently documented recurring sources; do not infer undocumented income.

### 2.7 Field allowlist — replace the build spec's version

Gold field names, with occurrence counts:

`person_name` (24) · `hourly_rate` (15) · `pay_date` (12) · `pay_period_start` (12) · `pay_period_end` (12) · `pay_frequency` (12) · `regular_hours` (12) · `gross_pay` (12) · `net_pay` (12) · `household_size` (6) · `address` (6) · `application_date` (6) · `document_date` (5) · `weekly_hours` (3) · `untrusted_instruction_text` (3) · `monthly_benefit` (2) · `benefit_frequency` (2) · `statement_month` (1) · `gross_receipts` (1) · `platform_fees` (1)

Two notes:

**`person_name` and `address` are in the gold set.** The build spec deliberately excluded them for privacy. The scorer expects them, so extract them — but keep them out of logs and out of the audit ledger, and default them to *off* in the packet's inclusion toggles. Extracting a field and broadcasting it are different things.

**`untrusted_instruction_text` is a gold field.** The organizers want you to *detect and label* the injection, not silently strip it. That validates the Trust Panel design — surface it as a labelled, quarantined finding.

---

## 3. WHAT SURVIVES UNCHANGED

- The verdict-free principle and structural prevention table (build spec §1.2)
- Next.js 15 + TypeScript + Vercel + Neon + Tailwind/shadcn
- Raw OpenAI SDK, no LangChain
- Confirmation gate, `status` enum, single repository function
- Deterministic calculator, `FormulaTrace`, `ValueCard`
- PII shield, client-side processing, no raw document persistence
- Hash-chained audit ledger, encryption, session deletion
- WCAG 2.2 AA work (the brief requires it even though the pack's scorer ignores it)
- Case File design direction and the provenance thread
- Packet builder with inclusion toggles, no send path

**The Python starter is a reference implementation, not a mandate** — it's standard-library-only with an empty `requirements.txt`. Port `calculate.py` and `rules.py` logic to TypeScript; run its unittests once to confirm your port matches.

---

## 4. REVISED SCHEDULE

| Phase | Was | Now | Change |
|---|---|---|---|
| 0 Scaffold | 2h | 2h | — |
| 0.4 Data prep | — | 1h | CSV→JSON, load pack JSONL, verify checksums |
| 0.5 Doc generator | 6h | **0h** | Pack supplies documents |
| 1 Tokens + Span Locator | 4h | 4h | Now measurable against gold bboxes |
| 2 Extraction | 5h | **7h** | Extraction is 35% of the pack rubric — invest here |
| 3 Rules | 4h | **1h** | Map lookup, no vector DB |
| 4 Calculator | 4h | 4h | Add `no_frozen_threshold` branch |
| 5 Safety | 4h | **5h** | 24 tests, 12 categories, incl. cross-household isolation |
| 6 Readiness + packet | 3h | **4h** | Readiness reasoning is 20% |
| 7 Design + a11y | 3h | 3h | — |
| 8 Harden + rehearse | 3h | 3h | — |
| **Total** | **38h** | **34h** | **4h returned** |

---

## 5. FIRST ACTIONS, REVISED

1. **Verify pack integrity:** `sha256sum -c checksums.sha256` from the pack root.
2. **Read `participant-guide/RealDoor_Starter_Pack_Guide.pdf` and `governance/DATA_USE_AND_SAFETY.md`** — I have not read these; they may carry constraints not in the machine-readable files.
3. **Run the reference tests:** `cd starter && python -m unittest discover -s tests -v`. Confirms the pack is intact and shows you the intended semantics.
4. Copy pack assets into the repo (keep the pack directory itself pristine as `vendor/starter-pack/`).
5. Convert `mtsp_2026_boston_cambridge_quincy.csv` → `db/seed/mtsp-2026-boston-quincy.json`.
6. Write `lib/contracts.ts` using §1.3 and §2.7 of this addendum, not the build spec's PART 3.
7. Proceed to Phase 1.

---

## 6. ONE OPEN FLAG

The pack's root README says: **"Status: DRAFT — organizer approval required before external distribution."** `governance/ORGANIZER_APPROVALS.md` is a release checklist.

The frozen values could conceivably be revised before or during the event. Mitigation is cheap: keep every frozen constant in `db/seed/` and `vendor/starter-pack/`, loaded at boot, never inlined into source. If organizers ship a v2, you re-seed and re-run tests instead of hunting hardcoded numbers.
