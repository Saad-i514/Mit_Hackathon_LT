// Task 4 (DATA-PREP-RUNBOOK §6, revised for the pack). Validates the FROZEN dataset end to end with
// no credentials: the quincy seed, the 11-rule corpus, and the gold checklists must all agree.
// Every assertion fails loudly with a specific message. Wire into CI.
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { RuleSchema } from '../lib/contracts';
import { RULE_EFFECTIVE_DATE, HUD_AREA } from '../lib/config';

const PACK = 'vendor/starter-pack/realdoor-hackathon-starter-pack';
const SEED = 'db/seed/mtsp-2026-boston-quincy.json';
const errors: string[] = [];
const check = (cond: boolean, msg: string) => { if (!cond) errors.push(msg); };
// The limit list follows "...are ..."; split there so the year (2026) and MFI (164,600) are excluded.
const limitList = (s: string) => [...(s.split(/\bare\b/).pop() ?? '').matchAll(/[\d,]{4,}/g)]
  .map((m) => Number(m[0].replace(/,/g, '')));
const hasHeraKey = (o: unknown): boolean =>
  typeof o === 'object' && o !== null &&
  Object.entries(o).some(([k, v]) => /HERA/i.test(k) || hasHeraKey(v));

// ─── 1. Frozen seed ───
const seed = JSON.parse(readFileSync(SEED, 'utf8'));
const sizes = ['1', '2', '3', '4', '5', '6', '7', '8'];
check(seed.effective_date === RULE_EFFECTIVE_DATE, `seed effective_date != ${RULE_EFFECTIVE_DATE}`);
check(String(seed.hud_area).includes('Boston-Cambridge-Quincy'), 'seed area not Boston-Cambridge-Quincy');
check(seed.hud_area === HUD_AREA, `seed area "${seed.hud_area}" != config HUD_AREA`);
check(seed.median_family_income === 164600, 'seed MFI != 164600');
check(seed.verified_against_primary_hud_xlsx === true, 'seed not verified against primary HUD xlsx');
check(!hasHeraKey(seed), 'seed contains a HERA key (HERA Special columns must never be included)');
for (const s of sizes) {
  const row = seed.byHouseholdSize[s];
  check(!!row, `seed missing household size ${s}`);
  if (!row) continue;
  check(row['50'] < row['60'], `hh${s}: 50% not < 60%`);
  check(row['60'] === row.threshold, `hh${s}: threshold != 60%`);
  for (const b of ['50', '60', 'threshold'] as const) {
    check(Number.isInteger(row[b]) && row[b] > 0 && row[b] < 500000, `hh${s} ${b} not a sane positive integer`);
  }
}
for (const b of ['50', '60'] as const) {
  for (let i = 1; i < sizes.length; i++) {
    check(seed.byHouseholdSize[sizes[i]!][b] > seed.byHouseholdSize[sizes[i - 1]!][b],
      `${b}% not monotonic across household size at ${sizes[i]}`);
  }
}
// seed sha256 matches its meta
const meta = JSON.parse(readFileSync(SEED.replace('.json', '.meta.json'), 'utf8'));
const csvSha = createHash('sha256').update(readFileSync(meta.source_file)).digest('hex');
check(csvSha === meta.source_sha256, 'seed CSV sha256 does not match meta');

// ─── 2. Rule corpus (11 records, Map-loadable, cross-checked against the seed) ───
const rules = readFileSync(`${PACK}/rules/rule_corpus.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
check(rules.length === 11, `expected 11 rules, got ${rules.length}`);
check(new Set(rules.map((r) => r.rule_id)).size === rules.length, 'duplicate rule_id in corpus');
for (const r of rules) {
  const p = RuleSchema.safeParse(r);
  check(p.success, `rule ${r.rule_id} fails RuleSchema: ${p.success ? '' : p.error.issues[0]?.message}`);
}
const byId = new Map(rules.map((r) => [r.rule_id, r]));
// Corpus 60%/50% limits must match the seed exactly (the one place a wrong number hides).
const check60 = limitList(byId.get('HUD-MTSP-002')?.text ?? '');
const check50 = limitList(byId.get('HUD-MTSP-003')?.text ?? '');
check(check60.length === 8, `HUD-MTSP-002 should list 8 limits, found ${check60.length}`);
sizes.forEach((s, i) => check(check60[i] === seed.byHouseholdSize[s]['60'],
  `HUD-MTSP-002 hh${s} 60% (${check60[i]}) != seed (${seed.byHouseholdSize[s]['60']})`));
sizes.forEach((s, i) => check(check50[i] === seed.byHouseholdSize[s]['50'],
  `HUD-MTSP-003 hh${s} 50% (${check50[i]}) != seed (${seed.byHouseholdSize[s]['50']})`));

// ─── 3. Gold checklists agree with the seed thresholds ───
const checklists = JSON.parse(readFileSync(`${PACK}/evaluation/application_checklists.json`, 'utf8'));
const REVIEW_REASONS = new Set(['PAY_STUB_TOTAL_CONFLICT', 'GIG_INCOME_UNCORROBORATED', 'EMPLOYMENT_LETTER_EXPIRED']);
for (const hh of checklists) {
  const s = String(hh.household_size);
  check(hh.frozen_60_percent_threshold === seed.byHouseholdSize[s]?.['60'],
    `${hh.household_id}: checklist threshold ${hh.frozen_60_percent_threshold} != seed 60% ${seed.byHouseholdSize[s]?.['60']}`);
  for (const rr of hh.expected_review_reasons) {
    check(REVIEW_REASONS.has(rr), `${hh.household_id}: review_reason "${rr}" not in the enum`);
  }
}

// ─── 4. Optional reference corpus (non-fatal) ───
if (existsSync('data/derived/corpus-chunks.jsonl')) {
  const chunks = readFileSync('data/derived/corpus-chunks.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  check(new Set(chunks.map((c) => c.id)).size === chunks.length, 'reference corpus has duplicate chunk ids');
  console.log(`(reference corpus present: ${chunks.length} chunks — authority:reference, not scored)`);
}

// ─── Report ───
if (errors.length) {
  console.error(`\nVALIDATION FAILED — ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('\nVALIDATION PASSED — seed, 11-rule corpus, and gold checklists all agree.');
