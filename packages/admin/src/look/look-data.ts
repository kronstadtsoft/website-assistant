import type { Look, PackedLook } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { staff } from '../server/server.ts';

/** Where the pictures and the fonts of a look are for the panel. */
export const FILES = '/api/looks/files/';

interface Added {
  id: string;
  /** A font that has every weight in one file. */
  isVariable: boolean;
}

export async function addFile(body: Blob): Promise<Added> {
  return parseResponse(staff.looks.files.$post(undefined, { init: { body } }));
}

/** Everything that the look needs, as one file. */
export async function packLook(look: Look): Promise<Blob> {
  const packed = await parseResponse(staff.looks.pack.$post({ json: { look } }));
  return new Blob([JSON.stringify(packed)], { type: 'application/json' });
}

/** Null when it is another kind of file. Whatever else can be wrong with it, the server says. */
export async function unpackLook(file: Blob): Promise<Look | null> {
  const packed = parsed(await file.text());
  return isPacked(packed) ? parseResponse(staff.looks.unpack.$post({ json: packed })) : null;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isPacked(value: unknown): value is PackedLook {
  return typeof value === 'object' && value !== null && 'websiteAssistantLook' in value;
}
