// Hash-chained, append-only audit ledger (BUILD-SPEC Phase 5).
// hash = sha256(prev_hash || seq || event_type || canonical(payload)).
// Payloads carry field NAMES, statuses, and rule versions — NEVER document contents or field values.
import { createHash } from 'node:crypto';
import { RULE_SET_VERSION } from '../config';

export const GENESIS_HASH = '0'.repeat(64);

export type AuditPayload = Record<string, string | number | boolean>;

/** Deterministic JSON with recursively sorted keys — so the same payload always hashes the same. */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  const keys = Object.keys(v as object).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}`;
}

export function hashEvent(prevHash: string, seq: number, eventType: string, payload: AuditPayload): string {
  return createHash('sha256').update(`${prevHash}|${seq}|${eventType}|${canonical(payload)}`).digest('hex');
}

export interface LedgerEvent {
  seq: number;
  eventType: string;
  payload: AuditPayload;
  ruleVersion: string;
  prevHash: string;
  hash: string;
}

/** Append an event to an in-memory chain, computing its linked hash. */
export function appendEvent(chain: LedgerEvent[], eventType: string, payload: AuditPayload): LedgerEvent {
  const prevHash = chain.length ? chain[chain.length - 1]!.hash : GENESIS_HASH;
  const seq = chain.length;
  const event: LedgerEvent = {
    seq, eventType, payload, ruleVersion: RULE_SET_VERSION, prevHash,
    hash: hashEvent(prevHash, seq, eventType, payload),
  };
  chain.push(event);
  return event;
}

/** Walk the chain: every hash recomputes and every prev_hash links. Returns the first break, if any. */
export function verifyChain(chain: LedgerEvent[]): { valid: boolean; brokenAt?: number; reason?: string } {
  let prev = GENESIS_HASH;
  for (const e of chain) {
    if (e.prevHash !== prev) return { valid: false, brokenAt: e.seq, reason: 'prev_hash does not link' };
    if (e.hash !== hashEvent(e.prevHash, e.seq, e.eventType, e.payload)) {
      return { valid: false, brokenAt: e.seq, reason: 'hash does not match payload (tampered)' };
    }
    prev = e.hash;
  }
  return { valid: true };
}
