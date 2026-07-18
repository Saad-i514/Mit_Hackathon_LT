import { NextResponse } from 'next/server';
import { createSession, getSessionId, deleteSession } from '@/lib/session';

export const runtime = 'nodejs';

export async function POST() {
  return NextResponse.json({ sessionId: await createSession() });
}

// Hard delete: zeroes field rows, crypto-shreds the key, clears the cookie.
export async function DELETE() {
  const id = await getSessionId();
  if (!id) return NextResponse.json({ fields: 0 });
  return NextResponse.json(await deleteSession(id));
}
