import { NextResponse } from 'next/server';
import { readFileSync } from 'node:fs';
import { requireSession } from '@/lib/session';
import { loadManifest, docPath } from '@/lib/pack';
import { extractPdfTokens } from '@/lib/ocr/tokens';
import { extractDocument } from '@/lib/extraction/extract';
import { saveDraftFields } from '@/lib/repo';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request) {
  const { documentId } = await req.json();
  const doc = loadManifest().find((d) => d.document_id === documentId);
  if (!doc) return NextResponse.json({ error: 'unknown document' }, { status: 400 });

  const sessionId = await requireSession();
  const tokens = await extractPdfTokens(new Uint8Array(readFileSync(docPath(doc.file_name))));
  if (tokens.length === 0) {
    return NextResponse.json({
      documentId, documentType: doc.document_type, rasterized: doc.rasterized,
      fields: [], injections: [],
      note: 'This document is a scanned image with no text layer. OCR (Tesseract) path is not yet wired.',
    });
  }

  const result = await extractDocument({ documentId, tokens });
  const stored = await saveDraftFields(sessionId, documentId, result.fields);
  return NextResponse.json({
    documentId, documentType: result.documentType, rasterized: doc.rasterized,
    injections: result.injections,
    fields: stored.map((f) => ({
      id: f.id, field: f.field, value: f.value, status: f.status,
      confidence: f.confidence, evidence: f.evidence, abstain_reason: f.abstain_reason,
    })),
  });
}
