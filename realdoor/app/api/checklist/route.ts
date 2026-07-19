import { NextResponse } from 'next/server';
import { readFileSync } from 'node:fs';
import { getSessionId } from '@/lib/session';
import { getConfirmedFields } from '@/lib/repo';
import { loadManifest } from '@/lib/pack';
import { isCurrent } from '@/lib/readiness';
import { FRESHNESS_CUTOFF } from '@/lib/config';

export const runtime = 'nodejs';

const PACK = 'vendor/starter-pack/realdoor-hackathon-starter-pack';
const checklists = JSON.parse(readFileSync(`${PACK}/evaluation/application_checklists.json`, 'utf8'));
const DATE_FIELDS = ['document_date', 'pay_date', 'pay_period_end', 'application_date'];

export async function POST() {
  const sessionId = await getSessionId();
  if (!sessionId) return NextResponse.json({ error: 'no session' }, { status: 401 });

  const confirmed = await getConfirmedFields(sessionId);
  const typeOf = new Map(loadManifest().map((d) => [d.document_id, d.document_type]));

  // Which household are we working on, and which document types have confirmed evidence?
  const hid = [...new Set(confirmed.map((c) => c.documentId.slice(0, 6)))][0] ?? null;
  const hh = checklists.find((h: { household_id: string }) => h.household_id === hid);
  const required: string[] = hh?.required_document_types ?? [];

  // Freshness per present document from its confirmed date fields.
  const dateByDoc = new Map<string, string>();
  for (const c of confirmed) {
    if (DATE_FIELDS.includes(c.field) && c.value) {
      const prev = dateByDoc.get(c.documentId);
      if (!prev || c.value > prev) dateByDoc.set(c.documentId, c.value);
    }
  }
  const presentTypeDates = new Map<string, { date?: string }>();
  for (const [docId] of new Map(confirmed.map((c) => [c.documentId, true]))) {
    const t = typeOf.get(docId); if (!t) continue;
    presentTypeDates.set(t, { date: dateByDoc.get(docId) });
  }

  const items = required.map((type) => {
    const present = presentTypeDates.get(type);
    if (!present) return { doc_type: type, status: 'missing', label: 'Missing' };
    if (present.date === undefined) return { doc_type: type, status: 'unknown', label: 'Present · date unknown', anchor: null };
    const current = isCurrent(present.date);
    return { doc_type: type, status: current ? 'present' : 'expired', label: current ? 'Present · current' : `Expired (before ${FRESHNESS_CUTOFF})`, anchor: present.date };
  });

  return NextResponse.json({ household_id: hid, cutoff: FRESHNESS_CUTOFF, items });
}
