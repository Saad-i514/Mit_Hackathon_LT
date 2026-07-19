import { NextResponse } from 'next/server';
import { getSessionId } from '@/lib/session';
import { confirmField } from '@/lib/repo';
import { appendAudit } from '@/lib/audit/repo';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const sessionId = await getSessionId();
  if (!sessionId) return NextResponse.json({ error: 'no session' }, { status: 401 });
  const { id, value } = await req.json();
  const { field, status } = await confirmField(sessionId, id, value);   // value undefined = confirm
  await appendAudit(sessionId, status === 'corrected' ? 'field_corrected' : 'field_confirmed', { field });
  return NextResponse.json({ ok: true, status });
}
