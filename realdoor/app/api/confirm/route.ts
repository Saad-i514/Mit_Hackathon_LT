import { NextResponse } from 'next/server';
import { getSessionId } from '@/lib/session';
import { confirmField } from '@/lib/repo';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const sessionId = await getSessionId();
  if (!sessionId) return NextResponse.json({ error: 'no session' }, { status: 401 });
  const { id, value } = await req.json();
  await confirmField(sessionId, id, value);   // value undefined = confirm; present = correct
  return NextResponse.json({ ok: true, status: value === undefined ? 'confirmed' : 'corrected' });
}
