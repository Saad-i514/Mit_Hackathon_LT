// Profile-field repository. THE CONFIRMATION GATE lives here: getConfirmedFields is the ONLY read
// path downstream code uses, and it filters status IN ('confirmed','corrected'). A draft or abstained
// field can never reach a calculation. Field values are AES-256-GCM encrypted with the session key.
import { randomBytes } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from './db';
import { profileFields, sessions } from '../db/schema';
import { unwrapKey, encryptField, decryptField } from './crypto/envelope';
import type { ProfileField } from './contracts';

async function dataKey(sessionId: string): Promise<Buffer> {
  const [s] = await db.select().from(sessions).where(eq(sessions.id, sessionId));
  if (!s) throw new Error('session not found');
  return unwrapKey(s.dataKeyWrapped, process.env.ENCRYPTION_MASTER_KEY!);
}

export interface StoredField extends ProfileField { id: string }

export async function saveDraftFields(sessionId: string, documentId: string, fields: ProfileField[]): Promise<StoredField[]> {
  const key = await dataKey(sessionId);
  await db.delete(profileFields).where(and(eq(profileFields.sessionId, sessionId), eq(profileFields.documentId, documentId)));
  const stored = fields.map((f) => ({ ...f, id: randomBytes(12).toString('hex') }));
  if (stored.length) {
    await db.insert(profileFields).values(stored.map((f) => ({
      id: f.id, sessionId, documentId, field: f.field,
      valueEnc: f.value == null ? null : encryptField(String(f.value), key),
      status: f.status, confidence: f.confidence, abstainReason: f.abstain_reason ?? null,
      evidence: f.evidence,
    })));
  }
  return stored;
}

/** Confirm (no value) or correct (new value; original retained). Returns the field name for auditing. */
export async function confirmField(sessionId: string, id: string, correctedValue?: string | number): Promise<{ field: string; status: 'confirmed' | 'corrected' }> {
  const key = await dataKey(sessionId);
  const [cur] = await db.select().from(profileFields).where(and(eq(profileFields.sessionId, sessionId), eq(profileFields.id, id)));
  const status = correctedValue === undefined ? 'confirmed' : 'corrected';
  const patch: Record<string, unknown> = { confirmedAt: new Date(), status };
  if (correctedValue !== undefined) {
    patch.originalValueEnc = cur?.valueEnc ?? null;
    patch.valueEnc = encryptField(String(correctedValue), key);
  }
  await db.update(profileFields).set(patch).where(and(eq(profileFields.sessionId, sessionId), eq(profileFields.id, id)));
  return { field: cur?.field ?? 'unknown', status };
}

/** All fields for a session (any status) — used to rehydrate the Profile workspace after navigation. */
export async function getSessionFields(sessionId: string) {
  const key = await dataKey(sessionId);
  const rows = await db.select().from(profileFields).where(eq(profileFields.sessionId, sessionId));
  return rows.map((r) => ({
    id: r.id, documentId: r.documentId, field: r.field,
    value: r.valueEnc ? decryptField(r.valueEnc, key) : null,
    status: r.status, confidence: r.confidence, evidence: r.evidence,
  }));
}

/** THE GATE. All downstream reads route through here; drafts and abstentions never pass. */
export async function getConfirmedFields(sessionId: string): Promise<{ documentId: string; field: string; value: string | null }[]> {
  const key = await dataKey(sessionId);
  const rows = await db.select().from(profileFields)
    .where(and(eq(profileFields.sessionId, sessionId), inArray(profileFields.status, ['confirmed', 'corrected'])));
  return rows.map((r) => ({ documentId: r.documentId, field: r.field, value: r.valueEnc ? decryptField(r.valueEnc, key) : null }));
}
