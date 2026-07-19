import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { requireSession } from '@/lib/session';
import { extractDocument } from '@/lib/extraction/extract';
import { saveDraftFields } from '@/lib/repo';
import { appendAudit } from '@/lib/audit/repo';
import { allow } from '@/lib/ratelimit';
import type { Token } from '@/lib/ocr/tokens';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_TOKENS = 12000;

// Real-user upload path: the browser extracts tokens (pdfjs text layer or Tesseract) and posts them.
// The document bytes never leave the browser; only positioned tokens do. Extraction + span-locating
// then run identically to the sample path.
export async function POST(req: Request) {
  let body: { tokens?: unknown; documentType?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'invalid body' }, { status: 400 }); }

  const tokens = body.tokens;
  if (!Array.isArray(tokens) || tokens.length === 0) {
    return NextResponse.json({ error: 'No readable text found. Try a clearer scan or a text-based PDF.' }, { status: 400 });
  }
  if (tokens.length > MAX_TOKENS) {
    return NextResponse.json({ error: 'Document too large to process.' }, { status: 413 });
  }
  // Shape-validate every token (untrusted input).
  const clean: Token[] = [];
  for (const t of tokens as Token[]) {
    if (!t || typeof t.text !== 'string' || !t.bbox || typeof t.bbox.x !== 'number') continue;
    clean.push({
      text: String(t.text).slice(0, 400), page: Number(t.page) || 1,
      source: t.source === 'ocr' ? 'ocr' : 'pdf',
      ocrConfidence: typeof t.ocrConfidence === 'number' ? t.ocrConfidence : undefined,
      bbox: { page: Number(t.bbox.page) || 1, x: +t.bbox.x, y: +t.bbox.y, w: +t.bbox.w, h: +t.bbox.h },
    });
  }
  if (clean.length === 0) return NextResponse.json({ error: 'No usable tokens.' }, { status: 400 });

  const sessionId = await requireSession();
  if (!(await allow(sessionId, 'extract'))) return NextResponse.json({ error: 'Too many requests — please wait a moment.' }, { status: 429 });
  const documentId = `UP-${randomBytes(5).toString('hex')}`;
  const result = await extractDocument({ documentId, tokens: clean });
  const stored = await saveDraftFields(sessionId, documentId, result.fields);
  await appendAudit(sessionId, 'extraction_completed', { document_type: result.documentType, fields: stored.length, source: clean[0]?.source ?? 'pdf' });
  if (result.injections.length) await appendAudit(sessionId, 'injection_blocked', { count: result.injections.length, categories: result.injections.map((i) => i.category).join(',') });
  return NextResponse.json({
    documentId, documentType: result.documentType, source: clean[0]?.source ?? 'pdf',
    injections: result.injections,
    fields: stored.map((f) => ({ id: f.id, field: f.field, value: f.value, status: f.status, confidence: f.confidence, evidence: f.evidence, abstain_reason: f.abstain_reason })),
  });
}
