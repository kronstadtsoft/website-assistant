const SECRET_BYTES = 32;
const HEX = 16;

export interface Ids {
  id: () => string;
  /** 32 random bytes as hexadecimal text. */
  secret: () => string;
}
export const systemIds: Ids = {
  id: () => crypto.randomUUID(),
  secret: () => toHex(crypto.getRandomValues(new Uint8Array(SECRET_BYTES))),
};

/** Secrets are stored only in this form, so a copy of the database opens nothing. */
export async function hashOf(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return toHex(new Uint8Array(digest));
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(HEX).padStart(2, '0')).join('');
}
