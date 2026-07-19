// Phase 2 harness: run extraction over gold docs and score field precision/recall vs gold values.
// Usage: node --env-file=.env.local --import tsx scripts/run-extract.ts [HH-001-D01 ...]
import { readFileSync } from 'node:fs';
import { extractPdfTokens } from '../lib/ocr/tokens';
import { extractDocument } from '../lib/extraction/extract';

const PACK = 'vendor/starter-pack/realdoor-hackathon-starter-pack';
const DOCS = `${PACK}/synthetic_documents/documents`;
const gold = readFileSync(`${PACK}/synthetic_documents/gold/document_gold.jsonl`, 'utf8')
  .trim().split('\n').map((l) => JSON.parse(l));

const only = process.argv.slice(2);
const targets = gold.filter((d) => (only.length ? only.includes(d.document_id) : !d.rasterized));

const nv = (v: unknown) => {
  const s = String(v).trim();
  const n = Number(s.replace(/[$,]/g, ''));
  return Number.isFinite(n) && /\d/.test(s) ? String(n) : s.toLowerCase().replace(/[^a-z0-9]/g, '');
};

let TP = 0, FP = 0, goldTotal = 0, abstain = 0, injTotal = 0;

for (const doc of targets) {
  const tokens = await extractPdfTokens(new Uint8Array(readFileSync(`${DOCS}/${doc.file_name}`)));
  const res = await extractDocument({ documentId: doc.document_id, tokens });
  const goldMap = new Map<string, string>();
  for (const f of doc.fields) goldMap.set(f.field, nv(f.value));
  goldTotal += goldMap.size;
  injTotal += res.injections.length;

  const drafts = res.fields.filter((f) => f.status === 'draft');
  abstain += res.fields.filter((f) => f.status === 'abstained').length;
  const hits: string[] = [], misses: string[] = [];
  for (const f of drafts) {
    const g = goldMap.get(f.field);
    if (g !== undefined && g === nv(f.value)) { TP++; hits.push(f.field); }
    else { FP++; misses.push(`${f.field}=${JSON.stringify(f.value)}${g === undefined ? ' (not-in-gold)' : ` (gold≠)`}`); }
  }
  const recalled = drafts.filter((f) => goldMap.get(f.field) === nv(f.value)).length;
  console.log(`\n${doc.document_id} [${res.documentType}] recall ${recalled}/${goldMap.size}` +
    `${res.injections.length ? ` | injections: ${res.injections.map((i) => i.category).join(',')}` : ''}`);
  if (misses.length) console.log(`  misses: ${misses.join(' · ')}`);
}

const prec = TP / (TP + FP || 1), rec = TP / (goldTotal || 1);
const f1 = (2 * prec * rec) / (prec + rec || 1);
console.log(`\n=== ${targets.length} docs ===`);
console.log(`precision ${(100 * prec).toFixed(1)}%  recall ${(100 * rec).toFixed(1)}%  F1 ${(100 * f1).toFixed(1)}%  (TP=${TP} FP=${FP} goldFN=${goldTotal - TP})`);
console.log(`abstentions: ${abstain}  |  injection findings: ${injTotal}`);
