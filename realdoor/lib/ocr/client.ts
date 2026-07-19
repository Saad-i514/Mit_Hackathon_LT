// Browser-side token extraction for real uploads. The document bytes stay in the browser; only the
// positioned tokens are posted to the server. Digital PDFs use the pdfjs text layer; scanned pages
// and images fall back to Tesseract (its worker/wasm load from CDN on first use).
import type { Token } from './tokens';

export type Progress = (msg: string) => void;
export interface ExtractResult { tokens: Token[]; dim: { w: number; h: number }; usedOcr: boolean }

const MAX_OCR_PAGES = 3;

async function ocrCanvas(canvas: HTMLCanvasElement, onProgress: Progress) {
  const { createWorker } = await import('tesseract.js');
  onProgress('Loading OCR engine…');
  const worker = await createWorker('eng');
  onProgress('Reading text…');
  const { data } = await worker.recognize(canvas, {}, { blocks: true });
  await worker.terminate();
  const words: { text: string; bbox: { x0: number; y0: number; x1: number; y1: number }; confidence: number }[] = [];
  for (const b of data.blocks ?? [])
    for (const p of b.paragraphs ?? [])
      for (const l of p.lines ?? [])
        for (const w of l.words ?? []) words.push(w as never);
  return words;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
}

export async function extractFromFile(file: File, canvas: HTMLCanvasElement | null, onProgress: Progress): Promise<ExtractResult> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  return isPdf ? fromPdf(await file.arrayBuffer(), canvas, onProgress) : fromImage(file, canvas, onProgress);
}

/** Render page 1 of an already-processed file to a canvas — no OCR — for re-showing evidence. */
export async function renderFileFirstPage(file: File, canvas: HTMLCanvasElement): Promise<{ w: number; h: number }> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (isPdf) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const page = await pdf.getPage(1);
    const vp = page.getViewport({ scale: 1 });
    canvas.width = vp.width; canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
    return { w: vp.width, h: vp.height };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    canvas.width = img.width; canvas.height = img.height;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    return { w: img.width, h: img.height };
  } finally { URL.revokeObjectURL(url); }
}

async function fromPdf(buf: ArrayBuffer, canvas: HTMLCanvasElement | null, onProgress: Progress): Promise<ExtractResult> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  onProgress('Reading PDF…');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const tokens: Token[] = [];
  let dim = { w: 612, h: 792 };
  let usedOcr = false;

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    if (p === 1) {
      dim = { w: vp.width, h: vp.height };
      if (canvas) { canvas.width = vp.width; canvas.height = vp.height; await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise; }
    }
    const tc = await page.getTextContent();
    const items = (tc.items as { str?: string; transform: number[]; width: number; height: number }[]).filter((i) => i.str && i.str.trim());
    if (items.length > 0) {
      for (const it of items) tokens.push({ text: it.str!.trim(), page: p, source: 'pdf', bbox: { page: p, x: it.transform[4]!, y: vp.height - it.transform[5]! - it.height, w: it.width, h: it.height } });
    } else if (p <= MAX_OCR_PAGES) {
      usedOcr = true;
      onProgress(`Scanning page ${p}…`);
      const oc = document.createElement('canvas');
      const ovp = page.getViewport({ scale: 2 });
      oc.width = ovp.width; oc.height = ovp.height;
      await page.render({ canvasContext: oc.getContext('2d')!, viewport: ovp }).promise;
      for (const w of await ocrCanvas(oc, onProgress)) {
        if (!w.text.trim()) continue;
        tokens.push({ text: w.text.trim(), page: p, source: 'ocr', ocrConfidence: w.confidence / 100, bbox: { page: p, x: w.bbox.x0 / 2, y: w.bbox.y0 / 2, w: (w.bbox.x1 - w.bbox.x0) / 2, h: (w.bbox.y1 - w.bbox.y0) / 2 } });
      }
    }
  }
  return { tokens, dim, usedOcr };
}

async function fromImage(file: File, canvas: HTMLCanvasElement | null, onProgress: Progress): Promise<ExtractResult> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const dim = { w: img.width, h: img.height };
    const oc = document.createElement('canvas');
    oc.width = img.width; oc.height = img.height;
    oc.getContext('2d')!.drawImage(img, 0, 0);
    if (canvas) { canvas.width = img.width; canvas.height = img.height; canvas.getContext('2d')!.drawImage(img, 0, 0); }
    const tokens: Token[] = (await ocrCanvas(oc, onProgress))
      .filter((w) => w.text.trim())
      .map((w) => ({ text: w.text.trim(), page: 1, source: 'ocr' as const, ocrConfidence: w.confidence / 100, bbox: { page: 1, x: w.bbox.x0, y: w.bbox.y0, w: w.bbox.x1 - w.bbox.x0, h: w.bbox.y1 - w.bbox.y0 } }));
    return { tokens, dim, usedOcr: true };
  } finally { URL.revokeObjectURL(url); }
}
