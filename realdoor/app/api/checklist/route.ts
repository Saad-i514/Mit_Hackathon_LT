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
const DATE_FIELDS = ['document_date', 'pay_date', 'pay_period_end', 'application_date', 'benefit_award_date'];
const INCOME_FIELDS = ['gross_pay', 'hourly_rate', 'net_pay', 'monthly_benefit', 'gross_receipts'];

type Item = { doc_type: string; status: string; label: string; anchor?: string | null };

export async function POST() {
  const sessionId = await getSessionId();
  if (!sessionId) return NextResponse.json({ error: 'no session' }, { status: 401 });

  const confirmed = await getConfirmedFields(sessionId);
  const typeOf = new Map(loadManifest().map((d) => [d.document_id, d.document_type]));
  const hid = [...new Set(confirmed.map((c) => c.documentId.slice(0, 6)))][0] ?? null;
  const hh = checklists.find((h: { household_id: string }) => h.household_id === hid);

  // Newest confirmed date per document (for freshness).
  const dateByDoc = new Map<string, string>();
  for (const c of confirmed) {
    if (DATE_FIELDS.includes(c.field) && c.value) {
      const prev = dateByDoc.get(c.documentId);
      if (!prev || c.value > prev) dateByDoc.set(c.documentId, c.value);
    }
  }
  const fresh = (docId: string): { status: string; label: string; anchor: string | null } => {
    const d = dateByDoc.get(docId);
    if (d === undefined) return { status: 'unknown', label: 'Present · date unknown', anchor: null };
    return isCurrent(d) ? { status: 'present', label: 'Present · current', anchor: d } : { status: 'expired', label: `Expired (before ${FRESHNESS_CUTOFF})`, anchor: d };
  };

  let items: Item[];
  let mode: 'sample' | 'generic';

  if (hh) {
    // Sample household: check its exact required document types.
    mode = 'sample';
    const byType = new Map<string, string>();
    for (const docId of new Set(confirmed.map((c) => c.documentId))) { const t = typeOf.get(docId); if (t) byType.set(t, docId); }
    items = (hh.required_document_types as string[]).map((type) => {
      const docId = byType.get(type);
      if (!docId) return { doc_type: type, status: 'missing', label: 'Missing' };
      return { doc_type: type, ...fresh(docId) };
    });
  } else {
    // Real upload: a generic readiness checklist from the confirmed evidence.
    mode = 'generic';
    const docs = [...new Set(confirmed.map((c) => c.documentId))];
    const incomeDocs = docs.filter((d) => confirmed.some((c) => c.documentId === d && INCOME_FIELDS.includes(c.field)));
    const hasHouseholdSize = confirmed.some((c) => c.field === 'household_size' && c.value);
    const incomeStatus = incomeDocs.length
      ? incomeDocs.map(fresh).sort((a, b) => (a.status === 'expired' ? -1 : 1))[0]!   // surface the worst
      : { status: 'missing', label: 'Missing — add a pay stub, letter, or benefit statement' };
    items = [
      { doc_type: 'income_document', ...incomeStatus },
      { doc_type: 'household_size', status: hasHouseholdSize ? 'present' : 'missing', label: hasHouseholdSize ? 'Present' : 'Missing — confirm household size' },
    ];
  }

  return NextResponse.json({ household_id: hid, mode, cutoff: FRESHNESS_CUTOFF, items });
}
