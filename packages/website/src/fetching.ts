// Gets one public address as text.
import type { PageRead } from '@website-assistant/core';
import { webAddress } from '@website-assistant/core/website-address';

/** The name that a website uses in its rules for this reader. */
export const NAME = 'WebsiteAssistant';

const HEADERS = {
  'user-agent': `${NAME}/1.0`,
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8',
};
const TIMEOUT = 15_000;

/** What somebody hopes to find at an address. */
export interface Wanted {
  /** The kinds of content that are worth reading, or null for all. */
  types: ReadonlySet<string> | null;
  mostBytes: number;
}

export type Fetched =
  { ok: true; url: string; text: string; headers: Headers } | { ok: false; problem: Problem };
type Problem =
  | Extract<
      PageRead,
      { state: 'moved' | 'not a page' | 'too large' | 'missing' | 'refused' | 'failed' }
    >
  | { state: 'not allowed'; links: string[] };

/** What a website says with its numbers. All others may pass, such as "too many requests". */
const STATUS: Record<number, 'moved' | 'refused' | 'missing' | 'not allowed'> = {
  301: 'moved',
  302: 'moved',
  303: 'moved',
  307: 'moved',
  308: 'moved',
  401: 'not allowed',
  // What keeps robots away often says this only for a while.
  403: 'refused',
  404: 'missing',
  407: 'not allowed',
  410: 'missing',
  451: 'not allowed',
};

/** One request. */
export async function fetchText(
  fetch: typeof globalThis.fetch,
  url: string,
  { types, mostBytes }: Wanted,
  end: AbortSignal,
): Promise<Fetched> {
  const enough = new AbortController();
  const signal = AbortSignal.any([end, AbortSignal.timeout(TIMEOUT), enough.signal]);
  try {
    const response = await fetch(url, {
      headers: HEADERS,
      // Whoever asks decides whether the other address may be read.
      redirect: 'manual',
      signal,
    });
    const problem = problemOf(response, url, types);
    if (problem) {
      return { ok: false, problem };
    }
    const { body, headers } = response;
    const bytes = await unpacked(await bytesOf(body, mostBytes), mostBytes);
    signal.throwIfAborted();
    return bytes
      ? { ok: true, url, text: decode(bytes, headers), headers }
      : { ok: false, problem: { state: 'too large' } };
  } catch {
    return { ok: false, problem: { state: 'failed' } };
  } finally {
    // The rest of an answer that nobody wants stops, and nobody waits for that.
    enough.abort();
  }
}

const OK = 200;

function problemOf(
  { status, headers }: Response,
  url: string,
  types: Wanted['types'],
): Problem | null {
  if (status !== OK) {
    return problemWith(STATUS[status] ?? 'failed', headers.get('location') ?? '', url);
  }
  const [type = ''] = (headers.get('content-type') ?? '').split(';');
  return !types || types.has(type.trim().toLowerCase()) ? null : { state: 'not a page' };
}

function problemWith(
  state: (typeof STATUS)[number] | 'failed',
  location: string,
  url: string,
): Problem {
  switch (state) {
    case 'moved': {
      return movedTo(location, url);
    }
    case 'not allowed': {
      return { state, links: [] };
    }
    case 'missing':
    case 'refused':
    case 'failed': {
      return { state };
    }
  }
}

/** An address that leads to itself, or where nobody may ask, is broken. */
function movedTo(location: string, url: string): Problem {
  const to = webAddress(location, url);
  return to === null || to === url ? { state: 'failed' } : { state: 'moved', to };
}

/** Null when there are too many. */
async function bytesOf(
  body: ReadableStream<Uint8Array> | null,
  most: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = body?.getReader();
  for (let read = await reader?.read(); read?.value; read = await reader?.read()) {
    chunks.push(read.value);
    length += read.value.length;
    if (length > most) {
      return null;
    }
  }
  const bytes = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return bytes;
}

/** How a packed file begins. Lists of pages often are, and not every website says so. */
const PACKED = { first: 31, second: 139 } as const;

/** Null when there are too many bytes, also when they are only few until they are unpacked. */
async function unpacked(
  bytes: Uint8Array<ArrayBuffer> | null,
  most: number,
): Promise<Uint8Array | null> {
  return bytes?.[0] === PACKED.first && bytes[1] === PACKED.second
    ? bytesOf(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')), most)
    : bytes;
}

const IN_HEADERS = /charset\s*=\s*["']?(?<name>[\w-]+)/iu;
const IN_PAGE = /<meta\s[^>]*charset\s*=\s*["']?(?<name>[\w-]+)/iu;
const COMMENTS = /<!--[\s\S]*?(?:-->|$)/gu;
/** At the start of a file it says that the letters are the usual ones. */
const MARK = '\uFEFF';
const MARK_BYTES = 3;
/** So near the start a page says how its letters are written. */
const START = 2048;

/** Old pages do not write their letters as the rest of the world does now. */
function decode(bytes: Uint8Array, headers: Headers): string {
  const first = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes.subarray(0, MARK_BYTES));
  if (first === MARK) {
    return new TextDecoder().decode(bytes);
  }
  const start = new TextDecoder('latin1').decode(bytes.subarray(0, START));
  const name =
    IN_HEADERS.exec(headers.get('content-type') ?? '')?.groups?.['name'] ??
    IN_PAGE.exec(start.replaceAll(COMMENTS, ''))?.groups?.['name'];
  return decoderFor(name).decode(bytes);
}

function decoderFor(name: string | undefined): TextDecoder {
  try {
    return new TextDecoder(name);
  } catch {
    return new TextDecoder();
  }
}
