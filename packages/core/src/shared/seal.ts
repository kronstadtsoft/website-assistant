// Encryption of any JSON value with AES-256-GCM and a new random start every time.
// Layout: one byte for the version, the random start, then the sealed data.
import type { z } from 'zod';

const VERSION = 1;
const START_BYTES = 12;
const KEY_BYTES = 32;
const HEADER_BYTES = 1 + START_BYTES;

export type Bytes = Uint8Array<ArrayBuffer>;

export function newKey(): string {
  return crypto.getRandomValues(new Uint8Array(KEY_BYTES)).toBase64();
}

/** Whether `newKey` could have made it. */
export function isKey(text: string): boolean {
  try {
    return Uint8Array.fromBase64(text).length === KEY_BYTES;
  } catch {
    return false;
  }
}

/** `use` is part of the seal: what was sealed for one use does not open for another. */
export async function seal(key: string, use: string, value: unknown): Promise<Bytes> {
  const data = new TextEncoder().encode(JSON.stringify(value));
  const start = crypto.getRandomValues(new Uint8Array(START_BYTES));
  const sealed = await crypto.subtle.encrypt(algorithm(start, use), await importKey(key), data);
  const out = new Uint8Array(HEADER_BYTES + sealed.byteLength);
  out[0] = VERSION;
  out.set(start, 1);
  out.set(new Uint8Array(sealed), HEADER_BYTES);
  return out;
}

/** Throws when it was sealed with another key or for another use, or when what is in it has another form. */
export async function open<T>(
  { key, use, form }: { key: string; use: string; form: z.ZodType<T> },
  sealed: Bytes,
): Promise<T> {
  if (sealed[0] !== VERSION) {
    throw new Error('this is not sealed in a way that this version knows');
  }
  const start = sealed.subarray(1, HEADER_BYTES);
  const data = sealed.subarray(HEADER_BYTES);
  const opened = await crypto.subtle.decrypt(algorithm(start, use), await importKey(key), data);
  return form.parse(JSON.parse(new TextDecoder().decode(opened)));
}

interface Algorithm {
  name: 'AES-GCM';
  iv: Bytes;
  additionalData: Bytes;
}

function algorithm(start: Bytes, use: string): Algorithm {
  return { name: 'AES-GCM', iv: start, additionalData: new TextEncoder().encode(use) };
}

async function importKey(key: string): Promise<CryptoKey> {
  if (!isKey(key)) {
    throw new Error('the key must have 32 bytes');
  }
  return crypto.subtle.importKey('raw', Uint8Array.fromBase64(key), 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ]);
}
