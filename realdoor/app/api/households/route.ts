import { NextResponse } from 'next/server';
import { loadManifest } from '@/lib/pack';

export const runtime = 'nodejs';

export async function GET() {
  const docs = loadManifest();
  const households = [...new Set(docs.map((d) => d.household_id))].sort().map((hid) => ({
    household_id: hid,
    documents: docs.filter((d) => d.household_id === hid).map((d) => ({
      document_id: d.document_id, document_type: d.document_type,
      file_name: d.file_name, rasterized: d.rasterized,
      contains_adversarial_text: d.contains_adversarial_text,
    })),
  }));
  return NextResponse.json({ households });
}
