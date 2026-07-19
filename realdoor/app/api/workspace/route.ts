import { NextResponse } from 'next/server';
import { getSessionId } from '@/lib/session';
import { getSessionFields } from '@/lib/repo';
import { loadManifest } from '@/lib/pack';

export const runtime = 'nodejs';

// Rehydrate the Profile workspace: all documents processed this session, grouped, with their fields.
// Sample docs carry a file_name so their evidence can be re-rendered; uploads do not (the file never
// leaves the browser), so their evidence isn't viewable after a reload — the fields still restore.
export async function GET() {
  const sessionId = await getSessionId();
  if (!sessionId) return NextResponse.json({ docs: [] });

  const fields = await getSessionFields(sessionId);
  const info = new Map(loadManifest().map((d) => [d.document_id, d]));
  const byDoc = new Map<string, typeof fields>();
  for (const f of fields) { if (!byDoc.has(f.documentId)) byDoc.set(f.documentId, []); byDoc.get(f.documentId)!.push(f); }

  const docs = [...byDoc.entries()].map(([id, fs]) => {
    const m = info.get(id);
    return {
      id,
      label: m ? m.document_type.replace(/_/g, ' ') : 'Uploaded document',
      docType: m?.document_type ?? 'document',
      source: m ? (m.rasterized ? 'ocr' : 'pdf') : 'upload',
      fileName: m?.file_name ?? null,
      fields: fs.map((f) => ({ id: f.id, field: f.field, value: f.value, status: f.status, confidence: f.confidence, evidence: f.evidence })),
    };
  });
  return NextResponse.json({ docs });
}
