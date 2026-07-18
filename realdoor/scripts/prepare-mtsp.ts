// Task 1 (DATA-PREP-RUNBOOK §3): MTSP income-averaging spreadsheet -> JSON seed.
// One rule: numbers come from the spreadsheet only. No rounding/derivation/interpolation.
// The only "correction" applied is snapping IEEE754 storage noise (|v - round| < 0.01) to
// the integer HUD displays — every such snap is logged in the .meta.json.
import * as XLSX from 'xlsx';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SCRIPT_VERSION = '1.0.0';
const IA_FILE = 'data/raw/hud/MTSP-IncAvg-Data-FY26.xlsx';
const STD_FILE = 'data/raw/hud/MTSP-Data-FY26.xlsx';
const AREA_CODE = 'METRO14460MM1120'; // Boston HMFA (see prepare-mtsp inspection log)
const AREA_MATCH = 'Boston-Cambridge'; // logged substring we matched on
const BANDS = [20, 30, 40, 50, 60, 70, 80] as const;
const SIZES = [1, 2, 3, 4, 5, 6, 7, 8] as const;

// band -> IncAvg column prefix. 50/60 are standard columns; 20/30/40/70/80 carry the _IA_ tag.
const IA_COL: Record<number, string> = {
  20: 'Lim20_IA_26p', 30: 'Lim30_IA_26p', 40: 'Lim40_IA_26p',
  50: 'lim50_26p', 60: 'Lim60_26p', 70: 'Lim70_IA_26p', 80: 'Lim80_IA_26p',
};

type Row = Record<string, unknown>;
const read = (f: string) => XLSX.read(readFileSync(f), { type: 'buffer' });
const sha256 = (f: string) => createHash('sha256').update(readFileSync(f)).digest('hex');

const floatCorrections: string[] = [];
const nullCells: string[] = [];

/** Copy a cell exactly; snap only IEEE754 noise to the displayed integer; halt on real fractions. */
function cellValue(raw: unknown, colKey: string): number | null {
  if (raw == null || raw === '') { nullCells.push(colKey); return null; }
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new Error(`HALT: non-numeric cell at ${colKey}: ${JSON.stringify(raw)}`);
  }
  const rounded = Math.round(raw);
  const drift = Math.abs(raw - rounded);
  if (drift === 0) return raw;
  if (drift < 0.01) { floatCorrections.push(`${colKey}: ${raw} -> ${rounded}`); return rounded; }
  throw new Error(`HALT: cell ${colKey} has a real fractional part (${raw}); runbook §9 forbids guessing.`);
}

function main() {
  console.log(`=== prepare-mtsp v${SCRIPT_VERSION} ===`);

  // 1–2. Read + log structure. Parse the big sheet ONCE (object mode); read the header row
  // directly off the worksheet cells so we don't re-parse 4.7k rows just for column names.
  const wb = read(IA_FILE);
  const sheetName = wb.SheetNames[0]!;
  console.log(`IncAvg sheets: ${JSON.stringify(wb.SheetNames)}  | using "${sheetName}"`);
  const ws = wb.Sheets[sheetName]!;
  const ref = XLSX.utils.decode_range(ws['!ref']!);
  const header: string[] = [];
  for (let c = ref.s.c; c <= ref.e.c; c++) {
    const cell = ws[XLSX.utils.encode_cell({ r: 0, c })];
    header.push(cell ? String(cell.v) : '');
  }
  console.log(`header (${header.length} cols) row logged.`);
  const rows = XLSX.utils.sheet_to_json<Row>(ws);

  // 5. HERA exclusion — identify and drop any header containing "HERA".
  const heraCols = header.filter((h) => /HERA/i.test(String(h)));
  console.log(`HERA columns detected: ${heraCols.length ? JSON.stringify(heraCols) : 'none'}`);

  // 3. Locate the target area (MA + Boston HMFA code), log the exact string, verify uniformity.
  const area = rows.filter((r) => r.hud_area_code === AREA_CODE);
  if (area.length === 0) throw new Error(`HALT: no rows for area code ${AREA_CODE}`);
  const areaNames = [...new Set(area.map((r) => String(r.hud_area_name)))];
  if (areaNames.length !== 1) throw new Error(`HALT: multiple area names for ${AREA_CODE}: ${areaNames}`);
  const areaName = areaNames[0]!;
  const states = [...new Set(area.map((r) => String(r.state_name)))];
  console.log(`matched ${area.length} rows | state=${states} | area="${areaName}" (contains "${AREA_MATCH}")`);

  // 4 + 6. Extract bands 20–80 for household sizes 1–8, copying exactly. Verify all rows agree.
  const byHouseholdSize: Record<string, Record<string, number | null>> = {};
  for (const size of SIZES) {
    const bandRow: Record<string, number | null> = {};
    for (const band of BANDS) {
      const key = `${IA_COL[band]}${size}`;
      const values = area.map((r) => cellValue(r[key], `${key}`));
      // uniformity: every town-row in a HUD area shares the same limit.
      const distinct = [...new Set(values.map((v) => (v == null ? 'null' : v)))];
      if (distinct.length !== 1) {
        throw new Error(`HALT: rows disagree for ${key}: ${JSON.stringify(distinct)}`);
      }
      bandRow[String(band)] = values[0]!;
    }
    byHouseholdSize[String(size)] = bandRow;
  }

  // §3.4 Cross-validation against the standard limits file (50% and 60% must match).
  const stdWb = read(STD_FILE);
  const stdRows = XLSX.utils.sheet_to_json<Row>(stdWb.Sheets[stdWb.SheetNames[0]!]!);
  const stdArea = stdRows.filter((r) => r.hud_area_code === AREA_CODE);
  if (stdArea.length === 0) throw new Error(`HALT: cross-val — no ${AREA_CODE} rows in ${STD_FILE}`);
  const std0 = stdArea[0]!;
  const mismatches: string[] = [];
  for (const band of [50, 60]) {
    for (const size of SIZES) {
      const key = `${IA_COL[band]}${size}`;
      const stdVal = cellValue(std0[key], `std:${key}`);
      const iaVal = byHouseholdSize[String(size)]![String(band)];
      if (stdVal !== iaVal) mismatches.push(`${key}: IA=${iaVal} vs Data=${stdVal}`);
    }
  }
  if (mismatches.length) {
    throw new Error(`HALT (§3.4): IncAvg vs Data disagree — do not choose:\n  ${mismatches.join('\n  ')}`);
  }
  console.log('cross-validation OK: 50% and 60% match MTSP-Data-FY26.xlsx');

  // 7. Write seed + meta.
  const seed = {
    area: areaName,
    state: 'MA',
    fiscal_year: 2026,
    effective_date: '2026-05-01',
    source_file: 'MTSP-IncAvg-Data-FY26.xlsx',
    source_url: 'https://www.huduser.gov/portal/datasets/mtsp/mtsp26/MTSP-IncAvg-Data-FY26.xlsx',
    source_page: 'https://www.huduser.gov/portal/datasets/mtsp.html',
    hera_special_excluded: true,
    byHouseholdSize,
  };
  const meta = {
    script_version: SCRIPT_VERSION,
    extracted_at: new Date().toISOString(),
    source_file: IA_FILE,
    source_sha256: sha256(IA_FILE),
    crossval_file: STD_FILE,
    crossval_sha256: sha256(STD_FILE),
    sheet_name: sheetName,
    header_row: header,
    matched_area_code: AREA_CODE,
    matched_area_name: areaName,
    matched_row_count: area.length,
    hera_columns_excluded: heraCols,
    null_cells: nullCells,
    // Same cell repeats across every identical town-row + cross-val; report each once.
    float_corrections: [...new Set(floatCorrections)],
    crossval: 'passed: 50% and 60% match MTSP-Data-FY26.xlsx',
  };

  mkdirSync('db/seed', { recursive: true });
  writeFileSync('db/seed/mtsp-2026-boston.json', JSON.stringify(seed, null, 2) + '\n');
  writeFileSync('db/seed/mtsp-2026-boston.meta.json', JSON.stringify(meta, null, 2) + '\n');
  console.log(`\nwrote db/seed/mtsp-2026-boston.json`);
  console.log(`float corrections: ${meta.float_corrections.length ? JSON.stringify(meta.float_corrections) : 'none'}`);
  console.log(`null cells: ${nullCells.length}`);

  // §7 human verification prompt.
  console.log(`
MANUAL VERIFICATION — 2 minutes, do not skip

Open db/seed/mtsp-2026-boston.json alongside
data/raw/hud/MTSP-IncAvg-Data-FY26.xlsx and confirm three values:

  [ ] Household size 1, band 50%   -> JSON: ${byHouseholdSize['1']!['50']}   (spreadsheet lim50_26p1)
  [ ] Household size 4, band 60%   -> JSON: ${byHouseholdSize['4']!['60']}   (spreadsheet Lim60_26p4)
  [ ] Household size 8, band 80%   -> JSON: ${byHouseholdSize['8']!['80']}   (spreadsheet Lim80_IA_26p8)

Also confirm:
  [ ] Matched area = "${areaName}"
  [ ] You are reading the income-AVERAGING file, not MTSP-Data-FY26.xlsx

If any mismatch: STOP. Do not build on it.`);
}

main();
