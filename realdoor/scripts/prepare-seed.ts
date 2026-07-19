// Task 1 (REVISED per PACK-INTEGRATION-ADDENDUM §1.2): the seed is the FROZEN pack CSV, not the
// HUD xlsx. The scorer grades against these values. We still cross-check them against the primary
// HUD xlsx figures we parsed earlier — a "verified against primary source" line for judges.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const CSV = 'vendor/starter-pack/realdoor-hackathon-starter-pack/data/mtsp_2026_boston_cambridge_quincy.csv';
const XLSX_SEED = 'db/seed/mtsp-2026-boston.json'; // earlier HUD-xlsx-derived seed, used for verification only
const OUT = 'db/seed/mtsp-2026-boston-quincy.json';
const OUT_META = 'db/seed/mtsp-2026-boston-quincy.meta.json';

/** Minimal CSV parser handling double-quoted fields (one column, hud_area, is quoted). */
function parseCsv(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/);
  const split = (line: string) => {
    const out: string[] = []; let cur = ''; let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i]!;
      if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (c === ',' && !q) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur); return out;
  };
  const header = split(lines[0]!);
  return lines.slice(1).map((l) => Object.fromEntries(split(l).map((v, i) => [header[i]!, v])));
}

function main() {
  const raw = readFileSync(CSV, 'utf8');
  const rows = parseCsv(raw);
  console.log(`pack CSV rows: ${rows.length}`);

  const areas = [...new Set(rows.map((r) => r.hud_area))];
  const efd = [...new Set(rows.map((r) => r.effective_date))];
  const mfi = [...new Set(rows.map((r) => r.median_family_income))];
  if (areas.length !== 1 || efd.length !== 1 || mfi.length !== 1) {
    throw new Error(`HALT: CSV not uniform — areas=${areas} efd=${efd} mfi=${mfi}`);
  }

  const byHouseholdSize: Record<string, { '50': number; '60': number; threshold: number }> = {};
  for (const r of rows) {
    const size = r.household_size!;
    const l50 = Number(r.income_limit_50_percent);
    const l60 = Number(r.income_limit_60_percent);
    const thr = Number(r.core_challenge_threshold);
    if (!Number.isInteger(l50) || !Number.isInteger(l60) || thr !== l60) {
      throw new Error(`HALT: bad/unaligned CSV values at size ${size}: 50=${l50} 60=${l60} thr=${thr}`);
    }
    byHouseholdSize[size] = { '50': l50, '60': l60, threshold: thr };
  }

  // Cross-verify against the primary HUD xlsx-derived seed (50% and 60%).
  let verified = false;
  const diffs: string[] = [];
  if (existsSync(XLSX_SEED)) {
    const hud = JSON.parse(readFileSync(XLSX_SEED, 'utf8')).byHouseholdSize;
    for (const size of Object.keys(byHouseholdSize)) {
      for (const band of ['50', '60'] as const) {
        const a = byHouseholdSize[size]![band];
        const b = hud?.[size]?.[band];
        if (b !== a) diffs.push(`hh${size} ${band}%: pack=${a} vs HUD-xlsx=${b}`);
      }
    }
    verified = diffs.length === 0;
    console.log(verified
      ? 'verified: all 50%/60% match the primary HUD xlsx figures'
      : `WARNING: pack values differ from HUD xlsx (pack is authoritative for scoring):\n  ${diffs.join('\n  ')}`);
  } else {
    console.log('note: HUD xlsx seed not present — skipping primary-source cross-check');
  }

  const seed = {
    hud_area: areas[0],
    state: 'MA',
    fiscal_year: Number(rows[0]!.fiscal_year),
    effective_date: efd[0],
    median_family_income: Number(mfi[0]),
    core_challenge_band: 60,
    source_pdf_page: Number(rows[0]!.source_pdf_page),
    source_url: rows[0]!.source_url,
    seed_source: 'pack CSV (frozen challenge values) — mtsp_2026_boston_cambridge_quincy.csv',
    verified_against_primary_hud_xlsx: verified,
    byHouseholdSize,
  };
  const meta = {
    extracted_at: new Date().toISOString(),
    source_file: CSV,
    source_sha256: createHash('sha256').update(raw).digest('hex'),
    rows: rows.length,
    verification: { file: XLSX_SEED, verified, diffs },
  };

  mkdirSync('db/seed', { recursive: true });
  writeFileSync(OUT, JSON.stringify(seed, null, 2) + '\n');
  writeFileSync(OUT_META, JSON.stringify(meta, null, 2) + '\n');
  console.log(`\nwrote ${OUT}`);
  console.log(`hh1 60%=${byHouseholdSize['1']!['60']} · hh8 60%=${byHouseholdSize['8']!['60']} · MFI=${seed.median_family_income}`);
}

main();
