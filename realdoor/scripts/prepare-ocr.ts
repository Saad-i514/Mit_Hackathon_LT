// Precompute OCR tokens for the rasterized pack documents (frozen fixtures) into a seed, loaded at
// request time. IMPORTANT: importing tesseract.js patches Node's worker env and breaks pdfjs canvas
// rendering — so render EVERY page first (pass 1), then dynamic-import tesseract and OCR (pass 2).
import { readFileSync, writeFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { loadManifest, docPath } from '../lib/pack';
import type { Token } from '../lib/ocr/tokens';

const SCALE = 2;

// ── Pass 1: render rasterized pages to PNG (no getTextContent, no tesseract — both corrupt the
// pdfjs Node loopback port and make render throw DataCloneError). Use the manifest's rasterized flag.
const renders: Record<string, Buffer[]> = {};
for (const d of loadManifest()) {
  if (!d.rasterized) continue;
  const bytes = new Uint8Array(readFileSync(docPath(d.file_name)));
  try {
    const doc = await getDocument({ data: bytes, useSystemFonts: true }).promise;
    const pngs: Buffer[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale: SCALE });
      const c = createCanvas(vp.width, vp.height);
      await page.render({ canvasContext: c.getContext('2d') as unknown as CanvasRenderingContext2D, viewport: vp }).promise;
      pngs.push(c.toBuffer('image/png'));
    }
    renders[d.document_id] = pngs;
    console.log(`rendered ${d.document_id} (${pngs.length}p)`);
  } catch (e) {
    console.warn(`render failed ${d.document_id}: ${(e as Error).name}`);
  }
}

// ── Pass 2: OCR (tesseract imported only now) ──
const { createWorker } = await import('tesseract.js');
const worker = await createWorker('eng');
const out: Record<string, Token[]> = {};
for (const [docId, pngs] of Object.entries(renders)) {
  const tokens: Token[] = [];
  for (let i = 0; i < pngs.length; i++) {
    const { data: d } = await worker.recognize(pngs[i]!, {}, { blocks: true });
    for (const b of d.blocks ?? [])
      for (const par of b.paragraphs ?? [])
        for (const l of par.lines ?? [])
          for (const w of l.words ?? []) {
            const text = (w.text ?? '').trim();
            if (!text) continue;
            tokens.push({
              text, page: i + 1, source: 'ocr', ocrConfidence: (w.confidence ?? 0) / 100,
              bbox: { page: i + 1, x: w.bbox.x0 / SCALE, y: w.bbox.y0 / SCALE, w: (w.bbox.x1 - w.bbox.x0) / SCALE, h: (w.bbox.y1 - w.bbox.y0) / SCALE },
            });
          }
  }
  out[docId] = tokens;
  console.log(`ocr ${docId}: ${tokens.length} tokens`);
}
await worker.terminate();
writeFileSync('db/seed/ocr-tokens.json', JSON.stringify(out));
console.log(`\nwrote db/seed/ocr-tokens.json (${Object.keys(out).length} docs)`);
process.exit(0);
