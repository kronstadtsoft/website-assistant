// The link that lets a person in once, the same for every way of signing in.
import {
  hashOf,
  type Invited,
  type Linked,
  RefusedError,
  type SignInStore,
} from '@website-assistant/core';
import { z } from 'zod';

const MAX_TOKEN = 200;
export const Token = z.string().min(1).max(MAX_TOKEN);

/** Whom the link lets in, or null when it no longer works. */
export async function openedBy(
  token: string,
  { store, now }: { store: Pick<SignInStore, 'linked'>; now: number },
): Promise<(Invited & { person: Linked }) | null> {
  const linkHash = await hashOf(token);
  const person = await store.linked(linkHash, now);
  return person && { person, linkHash };
}

/** False when the link stopped working since it was opened, because somebody used it, or an owner sent a new one. */
export async function isUsed(using: Promise<void>): Promise<boolean> {
  try {
    await using;
    return true;
  } catch (error) {
    if (error instanceof RefusedError && error.reason === 'not found') {
      return false;
    }
    throw error;
  }
}
