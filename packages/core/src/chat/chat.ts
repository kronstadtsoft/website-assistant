// What a visitor can do: open a conversation, ask, read it again, rate an answer, delete everything.
import type { Deletions } from '../backup/deletions.ts';
import { FileId } from '../look/look.ts';
import type { LookFile, LookFileStore } from '../look/look-files.ts';
import { hashOf } from '../shared/secrets.ts';
import type { Locale } from '../shared/values.ts';
import { localeFor, SiteId } from '../site/settings.ts';
import type { Site, SiteStore } from '../site/site-store.ts';
import type { Trace } from '../trace/trace.ts';
import { Tracer } from '../trace/tracer.ts';
import { type AskDeps, ask, type SentQuestion } from './ask.ts';
import type { Visitor } from './chat-store.ts';
import { type Conversation, expiryOf } from './turn.ts';
import type { Asked, TurnView } from './turn-view.ts';

type Opened =
  { ok: true; token: string; locale: Locale } | { ok: false; why: 'too many' | 'closed' };

export interface ChatDeps extends AskDeps {
  sites: Pick<SiteStore, 'current'>;
  lookFiles: Pick<LookFileStore, 'get'>;
  deletions: Pick<Deletions, 'noteChat'>;
  /** Keeps a trace. It must not slow down or break the answer. */
  trace: (trace: Trace) => void;
}

/** The token is in the browser of the visitor, and works only on the site that opened the chat. */
export interface Caller {
  site: string;
  token: string;
}

export interface Chat {
  /** Null when there is no such site, or when it is switched off. */
  site: (id: string) => Promise<Site | null>;
  /** A picture or a font of a look. */
  file: (id: string) => Promise<LookFile | null>;
  open: (siteId: string, wanted: string | null, network: string) => Promise<Opened>;
  /** Null when there is no such chat any more. */
  history: (caller: Caller) => Promise<{ locale: Locale; turns: TurnView[] } | null>;
  ask: (caller: Caller, sent: SentQuestion) => Promise<Asked>;
  rate: (caller: Caller, turn: string, helpful: boolean | null) => Promise<boolean>;
  forget: (caller: Caller) => Promise<void>;
}

export function createChat(deps: ChatDeps): Chat {
  const { chats, sites, lookFiles, limiter, clock, ids } = deps;

  async function siteOf(id: string): Promise<Site | null> {
    return SiteId.safeParse(id).success ? sites.current(id) : null;
  }

  return {
    site: siteOf,
    file: async (id) => (FileId.safeParse(id).success ? lookFiles.get(id) : null),

    async open(siteId, wanted, network) {
      if (!(await limiter.allow('opening', await hashOf(`${siteId} ${network}`)))) {
        return { ok: false, why: 'too many' };
      }
      const site = await siteOf(siteId);
      if (!site) {
        return { ok: false, why: 'closed' };
      }
      const token = ids.secret();
      const now = clock.now();
      const conversation: Conversation = {
        id: ids.id(),
        site: siteId,
        locale: localeFor(site.settings, wanted),
        startedAt: now,
        expiresAt: expiryOf(site.settings, now),
      };
      const isOpen = await chats.open(conversation, await hashOf(token));
      return isOpen
        ? { ok: true, token, locale: conversation.locale }
        : { ok: false, why: 'closed' };
    },

    history: async (caller) => chats.ofVisitor(await visitorOf(caller), clock.now()),

    async ask(caller, sent) {
      const tracer = new Tracer(ids.id(), 'answer', clock);
      const visitor = await visitorOf(caller);
      const { outcome, asked } = await ask(deps, { visitor, sent, tracer });
      if (outcome !== null) {
        deps.trace(tracer.end(outcome));
      }
      return asked;
    },

    rate: async (caller, turn, helpful) =>
      chats.rate(await visitorOf(caller), { turn, helpful, now: clock.now() }),

    async forget(caller) {
      const visitor = await visitorOf(caller);
      // A backup can bring back nothing that anybody said in it. So a flood of such chats leaves no notes behind.
      if (await chats.removeEmpty(visitor)) {
        return;
      }
      const conversation = await chats.idOf(visitor);
      if (conversation !== null) {
        await deps.deletions.noteChat(conversation, clock.now());
        await chats.removeOwn(visitor);
      }
    },
  };
}

async function visitorOf({ site, token }: Caller): Promise<Visitor> {
  return { site, tokenHash: await hashOf(token) };
}
