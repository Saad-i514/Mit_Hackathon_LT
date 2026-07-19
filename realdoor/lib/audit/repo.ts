// Persists the hash-chained audit ledger to Neon. Payloads carry field NAMES / counts only — never
// values or document text. The audit_events table blocks UPDATE/DELETE via a Postgres trigger.
import { randomBytes } from 'node:crypto';
import { eq, asc } from 'drizzle-orm';
import { db } from '../db';
import { auditEvents } from '../../db/schema';
import { appendEvent, verifyChain, type LedgerEvent, type AuditPayload } from './chain';

async function loadChain(sessionId: string): Promise<LedgerEvent[]> {
  const rows = await db.select().from(auditEvents).where(eq(auditEvents.sessionId, sessionId)).orderBy(asc(auditEvents.seq));
  return rows.map((r) => ({ seq: r.seq, eventType: r.eventType, payload: r.payloadJson as AuditPayload, ruleVersion: r.ruleVersion, prevHash: r.prevHash, hash: r.hash }));
}

/** Append one event, linking it to the session's current chain head. Best-effort — never throws into
 *  the request path. ponytail: reloads the chain each append (O(n), fine for a per-session ledger). */
export async function appendAudit(sessionId: string, eventType: string, payload: AuditPayload): Promise<void> {
  try {
    const chain = await loadChain(sessionId);
    const ev = appendEvent(chain, eventType, payload);
    await db.insert(auditEvents).values({
      id: randomBytes(10).toString('hex'), sessionId, seq: ev.seq, eventType: ev.eventType,
      payloadJson: ev.payload, prevHash: ev.prevHash, hash: ev.hash, ruleVersion: ev.ruleVersion,
    });
  } catch { /* audit is defensive; a failed write must not break the user action */ }
}

export interface AuditView {
  events: { seq: number; event_type: string; payload: AuditPayload; hash: string; prev_hash: string; created_at: string }[];
  result: { valid: boolean; brokenAt?: number; reason?: string };
}

export async function verifyLedger(sessionId: string): Promise<AuditView> {
  const rows = await db.select().from(auditEvents).where(eq(auditEvents.sessionId, sessionId)).orderBy(asc(auditEvents.seq));
  const chain: LedgerEvent[] = rows.map((r) => ({ seq: r.seq, eventType: r.eventType, payload: r.payloadJson as AuditPayload, ruleVersion: r.ruleVersion, prevHash: r.prevHash, hash: r.hash }));
  return {
    events: rows.map((r) => ({ seq: r.seq, event_type: r.eventType, payload: r.payloadJson as AuditPayload, hash: r.hash, prev_hash: r.prevHash, created_at: (r.createdAt as Date)?.toISOString?.() ?? String(r.createdAt) })),
    result: verifyChain(chain),
  };
}
