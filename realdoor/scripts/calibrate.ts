// Offline reliability eval: run extraction over the gold set, pair each located field's confidence
// with whether it actually matched gold, bin it, and compute Expected Calibration Error (ECE).
// Output db/seed/calibration.json for the Transparency "confidence calibration" panel. Run: npm run calibrate
import { readFileSync, writeFileSync } from 'node:fs';
import { extractPdfTokens, type Token } from '../lib/ocr/tokens';
import { extractDocument } from '../lib/extraction/extract';

const PACK = 'vendor/starter-pack/realdoor-hackathon-starter-pack';
const DOCS = `${PACK}/synthetic_documents/documents`;
const gold = readFileSync(`${PACK}/synthetic_documents/gold/document_gold.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const OCR: Record<string, Token[]> = JSON.parse(readFileSync('db/seed/ocr-tokens.json', 'utf8'));

const nv = (v: unknown) => {
  const s = String(v).trim(); const n = Number(s.replace(/[$,]/g, ''));
  return Number.isFinite(n) && /\d/.test(s) ? String(n) : s.toLowerCase().replace(/[^a-z0-9]/g, '');
};

const samples: { conf: number; correct: boolean }[] = [];
for (const doc of gold) {
  const tokens = doc.rasterized ? (OCR[doc.document_id] ?? []) : await extractPdfTokens(new Uint8Array(readFileSync(`${DOCS}/${doc.file_name}`)));
  if (tokens.length === 0) continue;
  const res = await extractDocument({ documentId: doc.document_id, tokens });
  const goldMap = new Map<string, string>(doc.fields.map((f: { field: string; value: unknown }) => [f.field, nv(f.value)]));
  for (const f of res.fields) {
    if (f.status === 'abstained' || f.value == null) continue;
    const g = goldMap.get(f.field);
    samples.push({ conf: f.confidence, correct: g !== undefined && g === nv(f.value) });
  }
  console.log(`${doc.document_id}: ${res.fields.filter((f) => f.status !== 'abstained').length} located`);
}

// 5 equal-width confidence bins.
const B = 5;
const bins = Array.from({ length: B }, (_, i) => ({ lo: i / B, hi: (i + 1) / B, n: 0, conf: 0, acc: 0 }));
for (const s of samples) {
  const idx = Math.min(B - 1, Math.floor(s.conf * B));
  bins[idx]!.n++; bins[idx]!.conf += s.conf; bins[idx]!.acc += s.correct ? 1 : 0;
}
let ece = 0;
for (const b of bins) { if (b.n) { b.conf /= b.n; b.acc /= b.n; ece += (b.n / samples.length) * Math.abs(b.acc - b.conf); } }

const out = {
  n: samples.length,
  ece: Number(ece.toFixed(4)),
  overall_accuracy: Number((samples.filter((s) => s.correct).length / samples.length).toFixed(4)),
  bins: bins.filter((b) => b.n > 0).map((b) => ({ range: `${Math.round(b.lo * 100)}–${Math.round(b.hi * 100)}%`, count: b.n, confidence: Number(b.conf.toFixed(3)), accuracy: Number(b.acc.toFixed(3)) })),
  computed_at: new Date().toISOString(),
};
writeFileSync('db/seed/calibration.json', JSON.stringify(out, null, 2) + '\n');
console.log(`\nn=${out.n} ECE=${out.ece} acc=${out.overall_accuracy}`);
console.log(out.bins);
process.exit(0);
