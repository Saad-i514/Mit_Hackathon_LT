// Anonymous session: opaque token in an httpOnly SameSite=Strict cookie. No auth (accessible
// authentication 3.3.8 satisfied trivially). Each session carries a wrapped AES data key; deleting
// it crypto-shreds the session's field values.
import { cookies } from 'next/headers';
import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { sessions, profileFields } from '../db/schema';
import { generateDataKey, wrapKey } from './crypto/envelope';
import { appendAudit } from './audit/repo';

const COOKIE = 'rd_session';

export async function getSessionId(): Promise<string | null> {
  return (await cookies()).get(COOKIE)?.value ?? null;
}

export async function requireSession(): Promise<string> {
  return (await getSessionId()) ?? createSession();
}

export async function createSession(): Promise<string> {
  const id = randomBytes(16).toString('hex');
  const wrapped = wrapKey(generateDataKey(), process.env.ENCRYPTION_MASTER_KEY!);
  await db.insert(sessions).values({ id, dataKeyWrapped: wrapped, consentGranted: true });
  await appendAudit(id, 'session_created', {});
  (await cookies()).set(COOKIE, id, { httpOnly: true, sameSite: 'strict', secure: true, path: '/' });
  return id;
}

/** Hard delete: fields + session row (crypto-shred via key destruction), clear cookie. */
export async function deleteSession(id: string): Promise<{ fields: number }> {
  const removed = await db.delete(profileFields).where(eq(profileFields.sessionId, id)).returning();
  // Terminal ledger event survives deletion (append-only, no personal data) before the key is shredded.
  await appendAudit(id, 'session_deleted', { fields_removed: removed.length });
  await db.delete(sessions).where(eq(sessions.id, id));
  (await cookies()).delete(COOKIE);
  return { fields: removed.length };
}
