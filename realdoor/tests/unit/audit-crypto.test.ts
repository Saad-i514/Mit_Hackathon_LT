import { describe, it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { appendEvent, verifyChain, canonical, type LedgerEvent } from '../../lib/audit/chain';
import { generateDataKey, wrapKey, unwrapKey, encryptField, decryptField } from '../../lib/crypto/envelope';

describe('audit hash chain', () => {
  it('builds a valid linked chain and verifies', () => {
    const chain: LedgerEvent[] = [];
    appendEvent(chain, 'session_created', { session: 'abc' });
    appendEvent(chain, 'field_confirmed', { field: 'gross_pay' });      // NAME only, never the value
    appendEvent(chain, 'calculation_run', { trace: 'annual_income' });
    expect(verifyChain(chain).valid).toBe(true);
    expect(chain[0]!.prevHash).toBe('0'.repeat(64));
  });

  it('detects tampering with a past payload', () => {
    const chain: LedgerEvent[] = [];
    appendEvent(chain, 'session_created', { session: 'abc' });
    appendEvent(chain, 'field_corrected', { field: 'household_size' });
    chain[0]!.payload.session = 'evil';                                  // tamper
    const r = verifyChain(chain);
    expect(r.valid).toBe(false);
    expect(r.brokenAt).toBe(0);
  });

  it('canonical form is key-order independent', () => {
    expect(canonical({ b: 1, a: 2 })).toBe(canonical({ a: 2, b: 1 }));
  });
});

describe('AES-256-GCM envelope', () => {
  const master = randomBytes(32).toString('base64');

  it('wraps/unwraps a data key and round-trips a field value', () => {
    const dataKey = generateDataKey();
    const wrapped = wrapKey(dataKey, master);
    expect(unwrapKey(wrapped, master).equals(dataKey)).toBe(true);

    const enc = encryptField('85700', dataKey);
    expect(enc).not.toContain('85700');
    expect(decryptField(enc, dataKey)).toBe('85700');
  });

  it('rejects tampered ciphertext (auth tag)', () => {
    const dataKey = generateDataKey();
    const enc = encryptField('secret', dataKey);
    const [iv, tag, ct] = enc.split('.');
    const forged = `${iv}.${tag}.${Buffer.from('zzzz').toString('base64')}${ct}`;
    expect(() => decryptField(forged, dataKey)).toThrow();
  });

  it('rejects a wrong master key', () => {
    const dataKey = generateDataKey();
    const wrapped = wrapKey(dataKey, master);
    expect(() => unwrapKey(wrapped, randomBytes(32).toString('base64'))).toThrow();
  });
});
