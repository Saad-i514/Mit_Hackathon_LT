// Field-level AES-256-GCM envelope encryption (BUILD-SPEC Phase 5). Each session gets a random data
// key, wrapped by the master key in env; destroying the wrapped key on deletion = crypto-shredding.
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

const ALG = 'aes-256-gcm';
const IV_LEN = 12;

function masterKey(masterB64: string): Buffer {
  const k = Buffer.from(masterB64, 'base64');
  if (k.length !== 32) throw new Error('ENCRYPTION_MASTER_KEY must be 32 bytes (base64)');
  return k;
}

/** iv.tag.ciphertext, all base64. */
function seal(plaintext: Buffer, key: Buffer): string {
  const iv = randomBytes(IV_LEN);
  const c = createCipheriv(ALG, key, iv);
  const ct = Buffer.concat([c.update(plaintext), c.final()]);
  return `${iv.toString('base64')}.${c.getAuthTag().toString('base64')}.${ct.toString('base64')}`;
}

function open(envelope: string, key: Buffer): Buffer {
  const [iv, tag, ct] = envelope.split('.');
  if (!iv || !tag || !ct) throw new Error('malformed envelope');
  const d = createDecipheriv(ALG, key, Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(ct, 'base64')), d.final()]);
}

export const generateDataKey = () => randomBytes(32);

export const wrapKey = (dataKey: Buffer, masterB64: string) => seal(dataKey, masterKey(masterB64));
export const unwrapKey = (wrapped: string, masterB64: string) => open(wrapped, masterKey(masterB64));

export const encryptField = (plaintext: string, dataKey: Buffer) => seal(Buffer.from(plaintext, 'utf8'), dataKey);
export const decryptField = (envelope: string, dataKey: Buffer) => open(envelope, dataKey).toString('utf8');
