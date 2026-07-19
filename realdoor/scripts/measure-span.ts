// Phase 1 acceptance: measure Span Locator accuracy against the gold bboxes. Digital docs only —
// rasterized docs need the Tesseract path (browser). Metric: IoU ≥ 0.5 counts as a correct locate.
import { readFileSync, writeFileSync } from 'node:fs';
import { extractPdfTokens } from '../lib/ocr/tokens';
import { locateValue } from '../lib/extraction/span-locator';
import { goldToTopLeft, locatedCorrectly } from '../lib/ocr/span';

const PACK = 'vendor/starter-pack/realdoor-hackathon-starter-pack';
const DOCS = `${PACK}/synthetic_documents/documents`;

interface GoldField { field: string; value: string | number; page: number; bbox: [number, number, number, number] }
interface GoldDoc {
  document_id: string; file_name: string; rasterized: boolean;
  page_size_points: [number, number]; fields: GoldField[];
}

const gold: GoldDoc[] = readFileSync(`${PACK}/synthetic_documents/gold/document_gold.jsonl`, 'utf8')
  .trim().split('\n').map((l) => JSON.parse(l));

let total = 0, located = 0, hit = 0, abstained = 0;
const byType: Record<string, { n: number; hit: number; abstain: number }> = {};
const perDoc: Record<string, { fields: number; hit: number; abstain: number }> = {};
let rasterizedSkipped = 0;

for (const doc of gold) {
  if (doc.rasterized) { rasterizedSkipped++; continue; }   // Tesseract path, not measured here
  const tokens = await extractPdfTokens(new Uint8Array(readFileSync(`${DOCS}/${doc.file_name}`)));
  const pageHeight = doc.page_size_points[1];
  perDoc[doc.document_id] = { fields: 0, hit: 0, abstain: 0 };
  for (const f of doc.fields) {
    total++; perDoc[doc.document_id]!.fields++;
    byType[f.field] ??= { n: 0, hit: 0, abstain: 0 };
    byType[f.field]!.n++;
    const goldBox = goldToTopLeft(f.bbox, f.page, pageHeight);
    const res = locateValue(f.value, tokens);
    if (!res.bbox) { abstained++; byType[f.field]!.abstain++; perDoc[doc.document_id]!.abstain++; continue; }
    located++;
    if (locatedCorrectly(res.bbox, goldBox)) { hit++; byType[f.field]!.hit++; perDoc[doc.document_id]!.hit++; }
  }
}

const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) : '0.0') + '%';
console.log(`\nSpan Locator accuracy (centre-containment or IoU≥0.5) — ${gold.length - rasterizedSkipped} digital docs (${rasterizedSkipped} rasterized skipped)`);
console.log(`  fields: ${total} | located: ${located} | abstained: ${abstained}`);
console.log(`  accuracy over located:  ${pct(hit, located)}  (${hit}/${located})`);
console.log(`  accuracy over all:      ${pct(hit, total)}  (${hit}/${total})`);
console.log('\n  by field type (hit/located, abstain):');
for (const [k, v] of Object.entries(byType).sort((a, b) => b[1].n - a[1].n)) {
  console.log(`    ${k.padEnd(26)} ${pct(v.hit, v.n - v.abstain)}  (${v.hit}/${v.n - v.abstain})  abstain=${v.abstain}`);
}

writeFileSync('data/derived/span-accuracy.json', JSON.stringify(
  { metric: 'centre-containment or IoU>=0.5', total, located, abstained, hit,
    accuracy_over_located: hit / (located || 1), accuracy_over_all: hit / (total || 1),
    rasterized_skipped: rasterizedSkipped, by_type: byType, per_doc: perDoc }, null, 2) + '\n');
console.log('\nwrote data/derived/span-accuracy.json');
