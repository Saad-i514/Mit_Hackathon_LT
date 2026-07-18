// Task 2 (DATA-PREP-RUNBOOK §4): corpus PDFs -> chunks (prose only; never table numbers).
// One rule: prose comes from PDFs. Pages that are >60% numeric are skipped (leaked tables).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const OUT_CHUNKS = 'data/derived/corpus-chunks.jsonl';
const OUT_MANIFEST = 'data/derived/corpus-manifest.json';

type Strategy = 'statute' | 'ruling' | 'hud_frontmatter' | 'hud_full';
interface DocCfg {
  id: string; file: string; title: string; url: string;
  authority: 'statute' | 'irs_ruling' | 'hud_guidance' | 'state_manual';
  effective_date: string; rule_year: number; strategy: Strategy;
  optional?: boolean; note?: string; date_precision?: 'day' | 'year'; table_only?: boolean;
}

// effective_date semantics (§4.3): HUD/MTSP docs = FY2026 date; statutes/rulings = doc's own date.
// Ruling day-dates: 2020-4 is factual (IRB 2020-08, 2020-02-18); 89-24/94-57 are pre-1996 and
// only year-precision is known, so they are anchored to YYYY-01-01 and flagged date_precision:'year'.
const DOCS: DocCfg[] = [
  { id: 'irc-42', file: 'irc-42.pdf', title: '26 U.S.C. §42 — Low-Income Housing Credit',
    url: 'https://www.law.cornell.edu/uscode/text/26/42', authority: 'statute',
    effective_date: '2026-05-01', rule_year: 2026, strategy: 'statute', date_precision: 'day' },
  { id: 'rev-rul-2020-4', file: 'rev-rul-2020-4.pdf', title: 'IRS Rev. Rul. 2020-4',
    url: 'https://www.irs.gov/pub/irs-irbs/irb20-08.pdf', authority: 'irs_ruling',
    effective_date: '2020-02-18', rule_year: 2026, strategy: 'ruling', date_precision: 'day' },
  { id: 'rev-rul-89-24', file: 'rev-rul-89-24.pdf', title: 'IRS Rev. Rul. 89-24',
    url: 'https://www.irs.gov/', authority: 'irs_ruling',
    effective_date: '1989-01-01', rule_year: 2026, strategy: 'ruling', date_precision: 'year' },
  { id: 'rev-rul-94-57', file: 'rev-rul-94-57.pdf', title: 'IRS Rev. Rul. 94-57',
    url: 'https://www.irs.gov/', authority: 'irs_ruling',
    effective_date: '1994-01-01', rule_year: 2026, strategy: 'ruling', date_precision: 'year' },
  // Table-only in practice: this PDF is 326pp of state income-limit tables with no prose front
  // matter. Runbook §0 forbids ingesting table numbers from PDFs; the numbers live in the seed.
  { id: 'hera-report', file: 'HERA-Income-Limits-Report-FY26.pdf', title: 'HUD FY2026 HERA Income Limits Report',
    url: 'https://www.huduser.gov/portal/datasets/mtsp.html', authority: 'hud_guidance',
    effective_date: '2026-05-01', rule_year: 2026, strategy: 'hud_frontmatter', date_precision: 'day',
    table_only: true },
  { id: 'mtsp-briefing', file: 'MTSP-Briefing-26.pdf', title: 'HUD FY2026 MTSP Briefing Materials',
    url: 'https://www.huduser.gov/portal/datasets/mtsp.html', authority: 'hud_guidance',
    effective_date: '2026-05-01', rule_year: 2026, strategy: 'hud_full', date_precision: 'day' },
  { id: 'hud-4350-3-ch5', file: 'hud-4350-3-ch5.pdf', title: 'HUD Handbook 4350.3 Ch. 5 — Determining Income',
    url: 'https://www.hud.gov/', authority: 'hud_guidance', optional: true,
    effective_date: '2026-05-01', rule_year: 2026, strategy: 'hud_full', date_precision: 'day',
    note: 'Partly superseded by HOTMA amendments' },
  // configured-but-optional; absent files are recorded, not fatal (§1.2)
  { id: 'mtsp-methodology', file: 'mtsp-2026-methodology.pdf', title: 'HUD FY2026 MTSP Methodology',
    url: 'https://www.huduser.gov/portal/datasets/mtsp.html', authority: 'hud_guidance', optional: true,
    effective_date: '2026-05-01', rule_year: 2026, strategy: 'hud_full', date_precision: 'day' },
  { id: 'ma-lihtc-manual', file: 'ma-lihtc-manual.pdf', title: 'MA EOHLC LIHTC Compliance Manual',
    url: 'https://www.mass.gov/', authority: 'state_manual', optional: true,
    effective_date: '2026-05-01', rule_year: 2026, strategy: 'hud_full', date_precision: 'day' },
];

const CORPUS_DIR = 'docs/corpus';
const est = (s: string) => Math.ceil(s.length / 4);          // ~4 chars/token
const numericRatio = (s: string) => {
  const nonSpace = s.replace(/\s/g, '');
  if (!nonSpace) return 0;
  return (nonSpace.match(/[\d.,$%]/g)?.length ?? 0) / nonSpace.length;
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

/** Extract per-page text, reconstructing line breaks from y-position deltas. */
async function extractPages(buf: Buffer): Promise<string[]> {
  const doc = await getDocument({ data: new Uint8Array(buf), useSystemFonts: true }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    let out = '';
    let lastY: number | null = null;
    for (const it of tc.items as any[]) {
      if (!('str' in it)) continue;
      const y = it.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 3) out += '\n';
      else if (out && !out.endsWith(' ') && !out.endsWith('\n')) out += ' ';
      out += it.str;
      lastY = y;
    }
    pages.push(out);
  }
  return pages;
}

/** Strip running heads/footers and normalise whitespace. Returns [clean, patternsStripped]. */
function stripBoilerplate(pageText: string): string {
  return pageText
    .replace(/^\s*Page \d+\s+TITLE 26[^\n]*$/gim, '')       // govinfo running head
    .replace(/^\s*§ ?42\s*$/gim, '')                          // bare section marks
    .replace(/^\s*\d+\s*$/gm, '')                             // lone page numbers
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface Section { path: string; text: string; startPage: number }

function sectionize(cfg: DocCfg, pages: string[], skipped: number[]): Section[] {
  // Build doc text with an offset->page map, honouring the strategy's page filter.
  const parts: { text: string; page: number }[] = [];
  pages.forEach((raw, i) => {
    const page = i + 1;
    const clean = stripBoilerplate(raw);
    if (!clean) return;
    // Runbook §4.1 prescribes a >60% numeric skip, but the actual HERA report is 100% tables at
    // ~0.58 numeric (state income-limit pages, no prose front matter). Skip at >0.45 to honour the
    // intent — never ingest a table page — while keeping genuine prose (IRC/rulings/briefing ~<0.2).
    if (cfg.strategy === 'hud_frontmatter' && numericRatio(clean) > 0.45) { skipped.push(page); return; }
    parts.push({ text: clean, page });
  });

  if (cfg.strategy === 'hud_frontmatter' || cfg.strategy === 'hud_full') {
    // One section per page — natural, avoids cross-page table bleed.
    return parts.map((p) => ({ path: `${cfg.title} · p${p.page}`, text: p.text, startPage: p.page }));
  }

  const full = parts.map((p) => p.text).join('\n');
  const pageAt = (offset: number) => {
    let acc = 0;
    for (const p of parts) { acc += p.text.length + 1; if (offset < acc) return p.page; }
    return parts[parts.length - 1]?.page ?? 1;
  };

  if (cfg.strategy === 'statute') {
    // Split on top-level subsections "(a) ", "(g) " at line start.
    const re = /\n(?=\([a-z]\) [A-Z])/g;
    const pieces = full.split(re);
    const secs: Section[] = [];
    let cursor = 0;
    for (const piece of pieces) {
      const m = piece.match(/^\(([a-z])\)/);
      const path = m ? `IRC §42(${m[1]})` : 'IRC §42';
      secs.push({ path, text: piece.trim(), startPage: pageAt(cursor) });
      cursor += piece.length;
    }
    return secs;
  }

  // ruling: some files are the whole IRB bulletin — narrow to just the target ruling first.
  let body = full;
  const num = cfg.title.match(/Rev\. Rul\. (\d{2,4}-\d+)/)?.[1];
  if (num) {
    const numRe = num.replace('-', '[-–]');
    // The number appears first in the bulletin's table of contents; the actual ruling body is a
    // later occurrence followed by ISSUE/HOLDING. Prefer that one; fall back to the first match.
    const hits = [...body.matchAll(new RegExp(`Rev\\.?\\s*Rul\\.?\\s*${numRe}\\b`, 'gi'))].map((m) => m.index!);
    const bodyHit = hits.find((i) => /\b(ISSUE|HOLDING|LAW AND ANALYSIS)\b/.test(body.slice(i, i + 4000)));
    const start = bodyHit ?? hits[0] ?? -1;
    if (start >= 0) {
      // Stop at the next IRB item of any kind (the bulletin continues with Notices/T.D.s/Procs
      // that aren't "Rev. Rul."), with a hard cap so we never swallow the rest of the bulletin.
      const rest = body.slice(start + 300);
      const bnd = rest.search(
        /(Rev\.?\s*Rul\.?\s*\d{2,4}[-–]\d+|Rev\.?\s*Proc\.?\s*\d{2,4}|Notice\s+20\d\d[-–]\d+|T\.?\s?D\.?\s*9\d{3}|Announcement\s+20\d\d|Part\s+I{1,3}\b)/i);
      const end = bnd >= 0 ? start + 300 + bnd : Math.min(body.length, start + 12000);
      body = body.slice(start, end);
    }
  }
  const re = /\n(?=(?:ISSUE|LAW AND ANALYSIS|LAW|ANALYSIS AND HOLDING|ANALYSIS|HOLDING|FACTS|DRAFTING INFORMATION)\b)/gi;
  const pieces = body.split(re);
  const secs: Section[] = [];
  let cursor = 0;
  const short = cfg.title.replace('IRS ', '');
  for (const piece of pieces) {
    const m = piece.match(/^([A-Z][A-Z ]{2,40})\b/);
    const heading = m ? m[1]!.trim() : 'TEXT';
    secs.push({ path: `${short} · ${heading}`, text: piece.trim(), startPage: pageAt(cursor) });
    cursor += piece.length;
  }
  return secs;
}

/** Window a section into 600–900 token chunks (max 1200), 100-token overlap, on whitespace. */
function windowSection(text: string): string[] {
  const TARGET = 800 * 4, MAX = 1200 * 4, OVERLAP = 100 * 4, MIN = 50 * 4;
  if (est(text) <= 1200) return [text];
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + TARGET, text.length);
    if (end < text.length) {
      const nl = text.lastIndexOf('\n', Math.min(start + MAX, text.length));
      const sp = text.lastIndexOf(' ', end);
      end = nl > start + MIN ? nl : (sp > start ? sp : end);
    }
    const chunk = text.slice(start, end).trim();
    if (chunk.length >= MIN) chunks.push(chunk);
    if (end >= text.length) break;
    const back = text.lastIndexOf(' ', end - OVERLAP);
    start = back > start ? back : end;
  }
  return chunks;
}

async function main() {
  mkdirSync('data/derived', { recursive: true });
  const lines: string[] = [];
  const manifest: any[] = [];

  for (const cfg of DOCS) {
    const path = `${CORPUS_DIR}/${cfg.file}`;
    if (!existsSync(path)) {
      manifest.push({ id: cfg.id, file: cfg.file, absent: true, optional: !!cfg.optional });
      console.log(`${cfg.optional ? 'optional' : 'REQUIRED'} doc absent: ${cfg.file}`);
      if (!cfg.optional) console.warn(`  WARNING: required doc ${cfg.file} missing — continuing without it.`);
      continue;
    }
    const buf = readFileSync(path);
    const sha = createHash('sha256').update(buf).digest('hex');
    const isPrimary = !/-secondary\.pdf$/i.test(cfg.file); // runbook §1.2

    if (cfg.table_only) {
      manifest.push({ id: cfg.id, file: cfg.file, sha256: sha, authority_level: cfg.authority,
        chunks: 0, excluded: true,
        reason: 'table-only PDF, no prose front matter; numbers sourced from db/seed, not ingested (runbook §0)' });
      console.log(`${cfg.id}: excluded (table-only; numbers come from the seed) — 0 chunks.`);
      continue;
    }

    const pages = await extractPages(buf);
    const scanned = pages.every((p) => stripBoilerplate(p).length === 0);
    if (scanned) {
      manifest.push({ id: cfg.id, file: cfg.file, sha256: sha, authority_level: cfg.authority,
        page_count: pages.length, chunks: 0, no_text_layer: true,
        warning: 'scanned image, no extractable text — OCR not applied; contributes no chunks' });
      console.warn(`${cfg.id}: scanned image (no text layer) — 0 chunks. OCR needed to include it.`);
      continue;
    }
    const skipped: number[] = [];
    const sections = sectionize(cfg, pages, skipped);

    let n = 0;
    for (const sec of sections) {
      for (const text of windowSection(sec.text)) {
        if (est(text) < 50) continue;
        if (numericRatio(text) > 0.6) continue; // never let a leaked table through
        const id = `${cfg.id}-${slug(sec.path)}-${String(n).padStart(4, '0')}`;
        lines.push(JSON.stringify({
          id, doc_id: cfg.id, doc_title: cfg.title, doc_url: cfg.url,
          section_path: sec.path, page_no: sec.startPage,
          effective_date: cfg.effective_date, rule_year: cfg.rule_year,
          authority_level: cfg.authority, is_primary: isPrimary,
          text, token_count: est(text), source_sha256: sha,
          ...(cfg.note ? { note: cfg.note } : {}),
          ...(cfg.date_precision === 'year' ? { date_precision: 'year' } : {}),
        }));
        n++;
      }
    }
    manifest.push({
      id: cfg.id, file: cfg.file, sha256: sha, authority_level: cfg.authority,
      page_count: pages.length, chunks: n, pages_skipped: skipped,
      strategy: cfg.strategy, is_primary: isPrimary,
      ...(cfg.date_precision === 'year' ? { date_precision: 'year (day unknown, anchored to Jan 1)' } : {}),
    });
    console.log(`${cfg.id}: ${pages.length}pp -> ${n} chunks (skipped ${skipped.length} numeric pages)`);
  }

  writeFileSync(OUT_CHUNKS, lines.join('\n') + (lines.length ? '\n' : ''));
  writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`\nwrote ${lines.length} chunks -> ${OUT_CHUNKS}`);
}

main();
