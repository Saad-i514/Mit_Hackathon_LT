import { NextResponse } from 'next/server';
import { readFileSync } from 'node:fs';
import { requireSession } from '@/lib/session';
import { loadManifest, docPath } from '@/lib/pack';
import { extractPdfTokens, type Token } from '@/lib/ocr/tokens';
import { extractDocument } from '@/lib/extraction/extract';
import { saveDraftFields } from '@/lib/repo';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Precomputed OCR tokens for rasterized fixtures (runtime pdfjs canvas render fails inside Next).
const OCR_TOKENS: Record<string, Token[]> = JSON.parse(readFileSync('db/seed/ocr-tokens.json', 'utf8'));

export async function POST(req: Request) {
  const { documentId } = await req.json();
  const doc = loadManifest().find((d) => d.document_id === documentId);
  if (!doc) return NextResponse.json({ error: 'unknown document' }, { status: 400 });

  const sessionId = await requireSession();
  const bytes = new Uint8Array(readFileSync(docPath(doc.file_name)));
  // Digital PDFs use the text layer; rasterized (image-only) pages use precomputed OCR tokens.
  let tokens = await extractPdfTokens(bytes);
  let source: 'pdf' | 'ocr' = 'pdf';
  if (tokens.length === 0) { tokens = OCR_TOKENS[documentId] ?? []; source = 'ocr'; }
  if (tokens.length === 0) {
    return NextResponse.json({
      documentId, documentType: doc.document_type, rasterized: doc.rasterized,
      fields: [], injections: [], note: 'This document could not be read (no text layer and OCR found nothing).',
    });
  }

  const result = await extractDocument({ documentId, tokens });
  const stored = await saveDraftFields(sessionId, documentId, result.fields);
  return NextResponse.json({
    documentId, documentType: result.documentType, rasterized: doc.rasterized, source,
    injections: result.injections,
    fields: stored.map((f) => ({
      id: f.id, field: f.field, value: f.value, status: f.status,
      confidence: f.confidence, evidence: f.evidence, abstain_reason: f.abstain_reason,
    })),
  });
}
