// A shop that sends its alerts to a mailbox in memory.
import type { Message } from '../../src/alerts/notifier.ts';
import { CHORES } from '../../src/shared/values.ts';
import type { TestParts } from '../index.ts';
import type { Shop } from './shop.ts';

export interface Mailbox {
  shop: Shop;
  /** Each message that arrived, as "to: subject". */
  arrived: string[];
  messages: Message[];
  /** While it says why, nothing arrives. */
  broken: { why: string | null };
  /** Finds and sends, as the timer does, while all the other chores work. Returns how many messages arrived. */
  look: () => Promise<number>;
}

/** A shop that sends its alerts here. */
export async function withMailbox(shop: Shop, parts: Partial<TestParts> = {}): Promise<Mailbox> {
  const arrived: string[] = [];
  const messages: Message[] = [];
  const broken: Mailbox['broken'] = { why: null };
  function take(to: string, message: Message): void {
    if (broken.why !== null) {
      throw Object.assign(new Error('no'), { name: broken.why });
    }
    arrived.push(`${to}: ${message.subject}`);
    messages.push(message);
  }
  const watched = shop.with({
    ...parts,
    notifiers: {
      email: async (to, message) => take(to, message),
      webhook: async (message) => take('webhook', message),
    },
  });
  async function look(): Promise<number> {
    const before = arrived.length;
    const { database, clock } = watched.parts;
    for (const chore of CHORES) {
      await database.chores.done(chore, clock.now());
    }
    await watched.office.chores.run('look for trouble');
    return arrived.length - before;
  }
  return { shop: watched, arrived, messages, broken, look };
}
