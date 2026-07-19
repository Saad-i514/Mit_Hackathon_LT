# RealDoor — Application-Readiness Copilot

> The AI extracts, explains, retrieves, calculates, and prepares. **The renter confirms. A qualified human decides.**

A renter-side copilot for affordable-housing (LIHTC / Section 42) income qualification. It reads your
documents and shows exactly where every value came from, answers rule questions with authoritative
citations, runs the exact income math against published HUD limits, and prepares a packet you control —
**without ever deciding your eligibility.**

**🔗 Live:** https://realdoor-chi.vercel.app · **Built for** Hack-Nation × RealPage · Challenge 03

---

## The one rule that governs everything

> RealDoor **never** determines eligibility. It never approves, denies, scores, ranks, or predicts acceptance.

This isn't enforced by prompting — it's **structurally impossible**:

| Failure mode | Structural prevention |
|---|---|
| Model emits an eligibility verdict | The output schema is `strict` and has **no** `eligible` / `score` / `rank` field — there is nothing to fill. |
| Model does the arithmetic and gets it wrong | The model never computes. A pure-TypeScript calculator produces every number. |
| Unconfirmed data influences a result | A `status` enum gate. All downstream reads filter `status IN ('confirmed','corrected')` in one repository function. |
| Sensitive data leaks | Only allowlisted fields persist, AES-256-GCM encrypted. Uploaded files never leave the browser. |
| Hallucinated evidence | Coordinates come from the PDF text layer or OCR — never the model. Unlocatable values **abstain**. |

---

## What it does

A three-stage journey plus a transparency console:

- **① Profile** — Add any documents (PDF / image, or **snap one with the camera**; scans are OCR'd in the
  browser). Each is read on its own; fields are extracted with a confidence score and a **click-to-source
  evidence box** — with a live **provenance thread** drawn from the field to its spot on the page. You
  confirm or correct every value before anything downstream can use it. A **guided completeness meter**
  always names the single next action, and a **plain-English summary** restates the result without ever
  stating a verdict. Multi-document workspace that persists across navigation.
- **② Understand** — Ask about LIHTC / Section 42. Answers are composed by GPT-5.4 **grounded only in a
  frozen 11-rule corpus** (keyword retrieval → cited generation), cited by `rule_id` with effective
  dates. "Decide for me" questions are **deflected**, never answered — in **English *and* Spanish**.
- **③ Prepare** — A readiness checklist (present / missing / **expired against the 60-day currency rule**),
  a what-if income explorer, and a renter-controlled **packet** (PDF + JSON) — download only, **no send
  path exists anywhere in the codebase.**
- **Transparency** — A **confidence-calibration report** (ECE across every extracted field), a published
  feature registry (every feature, its purpose, `is_protected_trait: false`), and a **tamper-evident
  audit ledger** you can verify live.
- **Fully bilingual (EN / ES)** — every page, tooltip, and result string translates live, and jargon
  carries a plain-language glossary tooltip. Interactive toast notifications surface every action.

---

## Results

| Metric | Result |
|---|---|
| Field extraction (16 digital gold docs) | **100% precision · 100% recall** |
| Span-Locator accuracy (evidence boxes) | **96%** (IoU / centre-containment vs gold) |
| Rules-retrieval recall@3 (36 gold Q&A) | **≥ 80%** |
| Adversarial suite | **25 tests / 12 categories** pass |
| Automated tests | **85 passing** (Vitest) · `tsc` strict clean |
| Deterministic outputs | reproduce the pack gold (e.g. HH-001 → `$56,316 · below_or_equal · READY_TO_REVIEW`) |

---

## Architecture

```
BROWSER (renter-controlled, trusted)
  Upload → pdfjs text layer / tesseract.js → Token[]{ text, page, bbox }
  → only positioned tokens leave the browser
        │  HTTPS + httpOnly session cookie
VERCEL FUNCTIONS (Next.js, runtime=nodejs)
  /api/extract(-tokens) → injection screen → GPT-5.4-mini (strict schema, no tools)
        → 2 passes → agreement signal → Span Locator (value → bbox, or ABSTAIN)
  ╔═══ CONFIRMATION GATE — status IN ('confirmed','corrected') or no read ═══╗
  /api/compute   → DETERMINISTIC CALCULATOR (pure TS, zero LLM)
                   income × threshold + 60-day freshness on EVERY doc → READY / NEEDS_REVIEW
  /api/rules     → keyword retrieve over 11 rules → GPT-5.4 composer / deflection (EN + ES)
  /api/audit     → hash-chained, append-only ledger (verify)
NEON POSTGRES (field-level AES-256-GCM)
  sessions │ profile_fields │ audit_events (hash chain + trigger) │ feature_registry
        ↓
  Packet assembled CLIENT-SIDE via pdf-lib. Download only.
```

---

## Tech stack

- **Framework:** Next.js 15 (App Router) · React 19 · TypeScript (strict)
- **Styling:** Tailwind CSS v4 · lucide-react icons
- **i18n:** custom EN/ES dictionary + `useLang()` hook — the entire app (not just the landing page) is bilingual
- **AI:** OpenAI **GPT-5.4-mini** (extraction) · **GPT-5.4** (rules composer) — raw SDK, no agent framework
- **Data:** Neon Postgres + Drizzle ORM (`@neondatabase/serverless`)
- **Docs/OCR:** `pdfjs-dist` (text layer) · `tesseract.js` (OCR) · `@napi-rs/canvas` (offline OCR precompute) · `pdf-lib` (packet)
- **Infra:** Vercel · Upstash Redis (rate limiting) · Zod v4 (contracts) · Vitest (tests)

---

## Project structure

```
realdoor/
├─ app/
│  ├─ (journey)/{profile,understand,prepare,transparency}/   # UI stages + shell
│  ├─ (journey)/{AppShell,ConsentGate,CameraCapture,        # shell + interactive widgets
│  │             ProvenanceThread,Term}.tsx
│  └─ api/{session,extract,extract-tokens,confirm,compute,   # route handlers
│          checklist,fields,workspace,rules,audit,consent}/
├─ lib/
│  ├─ contracts.ts        # Zod schemas: field allowlist, SubmissionSchema, etc.
│  ├─ config.ts           # frozen constants (models, dates, frequencies)
│  ├─ calc/               # deterministic calculator (ported from starter/calculate.py)
│  ├─ readiness/          # READY vs NEEDS_REVIEW + 60-day freshness on every required doc
│  ├─ i18n.ts             # EN/ES dictionary + useLang() hook (whole-app translation)
│  ├─ extraction/         # OpenAI extraction pipeline + span locator
│  ├─ ocr/                # pdfjs tokens, browser client extraction, span geometry
│  ├─ rules/              # corpus Map, keyword retrieval, refusal, composer
│  ├─ safety/             # injection screen, structural guards
│  ├─ audit/, crypto/, registry/, repo.ts, session.ts, ratelimit.ts
├─ db/  schema.ts · migrations/ · seed/            # Drizzle + frozen seeds (MTSP, rules, OCR tokens)
├─ scripts/  prepare-seed · prepare-corpus · validate-data · prepare-ocr · gen-*
├─ tests/  unit/ · integration/ · adversarial/    # 85 Vitest tests
├─ vendor/starter-pack/                            # organizer pack (pristine, checksum-verified)
└─ public/{documents,samples}/                     # sample + test PDFs
```

---

## Getting started

**Prerequisites:** Node 20+ (built on 24), a Neon Postgres database, and an OpenAI API key with GPT-5 access.

```bash
cd realdoor
npm install            # .npmrc pins legacy-peer-deps for the openai↔zod peer
```

Create **`realdoor/.env.local`** (gitignored):

```ini
OPENAI_API_KEY=sk-...
DATABASE_URL=postgresql://...neon.tech/neondb?sslmode=require
ENCRYPTION_MASTER_KEY=<`openssl rand -base64 32`>
UPSTASH_REDIS_REST_URL=https://...            # optional (rate limiting)
UPSTASH_REDIS_REST_TOKEN=...                  # optional
```

Set up the database (schema + the append-only audit trigger):

```bash
node --env-file=.env.local ./node_modules/drizzle-kit/bin.cjs migrate   # create tables
node --env-file=.env.local --import tsx scripts/db-harden.ts            # audit_events append-only trigger
node --env-file=.env.local --import tsx scripts/check-env.ts            # verify Neon / OpenAI / Upstash
```

Run it:

```bash
npm run dev        # http://localhost:3000
```

> The frozen data (`db/seed/mtsp-2026-boston-quincy.json`, `rule_corpus.jsonl`, `ocr-tokens.json`) is
> already committed, so no data-prep step is required to run the app.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev / production build / serve |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm test` | Vitest suite (85 tests) |
| `npm run prepare:seed` | Pack CSV → frozen income-limit seed (cross-verified vs primary HUD xlsx) |
| `npm run prepare:corpus` | Reference PDFs → chunks (optional "learn more" layer) |
| `npm run validate:data` | Assert seed ↔ rule corpus ↔ gold checklists all agree |
| `npm run prepare:ocr` | Precompute OCR tokens for the rasterized fixtures |
| `npm run gen:icon` / `gen:sample` | Regenerate the app icon / synthetic test documents |

---

## Testing

```bash
npm test          # unit (calc, span, crypto, audit, safety), integration (gold, rules,
                  # span-locator), adversarial (25 tests / 12 categories)
```

Try the live app with the bundled synthetic documents:

- `…/samples/sample-pay-stub.pdf` — text-layer extraction
- `…/samples/sample-pay-stub-scan.png` — OCR path
- `…/samples/sample-application.pdf` — household size → enables Compute

Expected end-to-end: pay stub + application → **$57,200 · below_or_equal · READY_TO_REVIEW**.

---

## Safety & privacy design

- **Verdict-free by construction** — strict output schema with no eligibility/score/rank field.
- **Four injection layers** — structural fencing, capability starvation (no tools), a pre-flight
  detector, and post-flight invariants. Attacks are **surfaced** in the Trust Panel, never silently stripped.
- **Confirmation gate** — a single repository function; drafts and abstentions can never reach a calculation.
- **Field-level encryption** — AES-256-GCM with a per-session data key; deleting a session crypto-shreds it.
- **Tamper-evident audit** — `sha256(prev ‖ seq ‖ type ‖ payload)`, append-only via a Postgres trigger;
  payloads carry field **names/counts only**, never values.
- **Minimal retention** — uploaded files never leave the browser; only allowlisted fields persist;
  name/address stay out of logs and default **off** in the packet.
- **Honors the published limits** — the 60-day currency rule is enforced on **every** required document
  (an expired pay stub, letter, or application → `NEEDS_REVIEW`, never `READY`), and households outside
  the published 1–8 income table route to human review. The system never scores past the data it's given.
- **No send path** — the packet is download-only. `nodemailer` is not a dependency — grep for it.

---

## Data & licenses

The scored data is the organizer's **frozen challenge pack** (synthetic documents, an 11-rule corpus,
and income limits for the *Boston-Cambridge-Quincy, MA-NH HMFA*), committed under `vendor/starter-pack/`
(checksum-verified). Its frozen income limits were independently **cross-verified** against primary HUD
FY2026 MTSP spreadsheets. HUD/IRS materials are U.S. Government works (public domain). See
[`realdoor/docs/DATA-LICENSES.md`](realdoor/docs/DATA-LICENSES.md) for full provenance, including the
sources deliberately **not** used (LIHTC property DB, FMRs, expansion-pack demographic data) to honor the
"no hidden proxies" bar.

**All applicant documents and identities are synthetic. Never upload a real person's document.**

---

<sub>Built with Next.js on Vercel · Neon · OpenAI GPT-5.4. This tool provides readiness information and
calculations for human review — it is not legal advice and not an eligibility determination.</sub>
