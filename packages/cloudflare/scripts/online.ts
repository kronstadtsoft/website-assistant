// Whether the Workers of an installation answer at their addresses. A new address can take a while.
import { setTimeout as pause } from 'node:timers/promises';
import { z } from 'zod';
import { AdviceError } from './command.ts';

export interface Look {
  /** Whether a Worker of an installation answers at this address. */
  isOnline: (address: string) => Promise<boolean>;
  /** Before the next look. */
  wait: () => Promise<void>;
}

const TRIES = 30;
const BETWEEN_TRIES = 10_000;
const TIMEOUT = 10_000;
const Health = z.object({ ok: z.literal(true) });

export const LOOK: Look = {
  isOnline: answersWell,
  wait: async () => pause(BETWEEN_TRIES),
};

export async function untilOnline(addresses: string[], { isOnline, wait }: Look): Promise<void> {
  let missing = addresses;
  for (let tries = 0; tries < TRIES && missing.length > 0; tries++) {
    // Also before the first try: a computer remembers for a while that an address was not there.
    await wait();
    const online = await Promise.all(missing.map(async (address) => isOnline(address)));
    missing = missing.filter((_, index) => online[index] !== true);
  }
  if (missing.length > 0) {
    throw new AdviceError(
      `Everything is on Cloudflare, but ${missing.join(' and ')} does not answer at /health yet. A new address can take up to an hour. If the panel is behind Cloudflare Access, /health needs an exception there.`,
    );
  }
}

/** Whether both parts of a Worker work: its settings and its database. */
async function answersWell(address: string): Promise<boolean> {
  try {
    const signal = AbortSignal.timeout(TIMEOUT);
    const answer = await fetch(`${address}/health`, { signal, redirect: 'manual' });
    const body = Health.safeParse(await answer.json());
    return answer.ok && body.success;
  } catch {
    return false;
  }
}
