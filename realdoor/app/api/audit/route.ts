import { NextResponse } from 'next/server';
import { getSessionId } from '@/lib/session';
import { verifyLedger } from '@/lib/audit/repo';

export const runtime = 'nodejs';

export async function GET() {
  const sessionId = await getSessionId();
  if (!sessionId) return NextResponse.json({ events: [], result: { valid: true } });
  return NextResponse.json(await verifyLedger(sessionId));
}
