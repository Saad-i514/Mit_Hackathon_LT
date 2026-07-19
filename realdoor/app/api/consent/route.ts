import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/session';
import { appendAudit } from '@/lib/audit/repo';

export const runtime = 'nodejs';

export async function POST() {
  const id = await requireSession();
  await appendAudit(id, 'consent_granted', {});
  return NextResponse.json({ ok: true });
}
