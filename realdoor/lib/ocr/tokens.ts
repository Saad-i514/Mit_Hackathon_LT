// pdfjs text-layer token extraction → top-left-origin boxes. Digital PDFs only; rasterized pages
// have no text layer and go through the Tesseract path (browser Web Worker) instead.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { BBox } from '../contracts';

export interface Token {
  text: string;
  page: number;
  bbox: BBox;          // top-left origin
  source: 'pdf' | 'ocr';
  ocrConfidence?: number;
}

/** Reconstruct readable text from tokens (newline on vertical change), preserving rough layout. */
export function tokensToText(tokens: Token[]): string {
  let out = '';
  let lastPage = 0, lastY: number | null = null;
  for (const t of tokens) {
    if (t.page !== lastPage) { out += `\n`; lastPage = t.page; lastY = null; }
    if (lastY !== null && Math.abs(t.bbox.y - lastY) > 3) out += '\n';
    else if (out && !out.endsWith('\n')) out += ' ';
    out += t.text;
    lastY = t.bbox.y;
  }
  return out.trim();
}

/** Extract tokens from a digital PDF. Returns [] for pages with no text layer (rasterized). */
export async function extractPdfTokens(data: Uint8Array): Promise<Token[]> {
  const doc = await getDocument({ data, useSystemFonts: true }).promise;
  const tokens: Token[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    for (const it of tc.items as { str?: string; transform: number[]; width: number; height: number }[]) {
      const text = (it.str ?? '').trim();
      if (!text) continue;
      // transform = [a,b,c,d,e,f]; e = x (left), f = baseline y in PDF bottom-left space.
      tokens.push({
        text, page: p, source: 'pdf',
        bbox: { page: p, x: it.transform[4]!, y: viewport.height - it.transform[5]! - it.height, w: it.width, h: it.height },
      });
    }
  }
  return tokens;
}
