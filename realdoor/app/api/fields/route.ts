import { NextResponse } from 'next/server';
import { getSessionId } from '@/lib/session';
import { getConfirmedFields } from '@/lib/repo';

export const runtime = 'nodejs';

// Confirmed fields for the packet. Values decrypt here; the client decides what to include
// (name/address default OFF). Returned to the renter's own browser only.
export async function GET() {
  const sessionId = await getSessionId();
  if (!sessionId) return NextResponse.json({ error: 'no session' }, { status: 401 });
  return NextResponse.json({ fields: await getConfirmedFields(sessionId) });
}
