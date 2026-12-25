import type { Deletions } from '../backup/deletions.ts';
import type { ChatStore, ListedTurn, StoredChat, TurnFilter } from '../chat/chat-store.ts';
import { found } from '../shared/errors.ts';
import type { Page } from '../shared/page.ts';
import type { Clock } from '../shared/time.ts';
import { MAX_EXPORT, PAGE_SIZE } from '../shared/values.ts';
import type { Trace, TraceStore } from '../trace/trace.ts';
import type { AtWork } from './staff.ts';

export interface ConversationDesk {
  /** The questions of visitors, the newest one first. */
  list: (filter: TurnFilter) => Promise<Page<ListedTurn>>;
  read: (id: string) => Promise<StoredChat>;
  /** The newest `MAX_EXPORT` of them, to take along. `next` says that there are more. */
  export: (filter: TurnFilter) => Promise<Page<ListedTurn>>;
  /** What happened behind an answer, step by step. */
  trace: (id: string) => Promise<Trace>;
  remove: (id: string) => Promise<void>;
}

interface Deps {
  chats: ChatStore;
  traces: TraceStore;
  deletions: Deletions;
  clock: Clock;
}

export function createConversationDesk(
  { chats, traces, deletions, clock }: Deps,
  { need, act }: AtWork,
): ConversationDesk {
  return {
    async list(filter) {
      need('read');
      return chats.list(filter, { limit: PAGE_SIZE, now: clock.now() });
    },
    async read(id) {
      need('read');
      return found(await chats.read(id, clock.now()));
    },
    async export(filter) {
      const by = act('exports');
      return chats.export(by, filter, { limit: MAX_EXPORT, now: by.at });
    },
    async trace(id) {
      need('read');
      return found(await traces.get(id));
    },
    async remove(id) {
      const by = act('conversations');
      // A name that is no chat leaves nothing behind.
      found(await chats.read(id, by.at));
      await deletions.noteChat(id, by.at);
      await chats.remove(by, id);
    },
  };
}
