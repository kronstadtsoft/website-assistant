import type { Draft } from '../knowledge/draft.ts';
import type { Revision, TextState } from '../knowledge/text-store.ts';
import { found } from '../shared/errors.ts';
import type { AtWork } from './staff.ts';
import { type Trial, type TrialDeps, type TrialResult, tryQuestion } from './trial.ts';

/** How many of the newest revisions the history of a text shows. */
const REVISIONS_SHOWN = 20;

/** A text and its history, the newest revision first. */
export interface WholeText {
  text: TextState;
  revisions: Revision[];
}

export interface TextDesk {
  list: (site: string) => Promise<TextState[]>;
  read: (id: string) => Promise<WholeText>;
  /** The identifier comes from whoever writes the text, so that sending it twice never makes two. Visitors do not get it yet. */
  create: (text: { id: string; site: string; draft: Draft }) => Promise<WholeText>;
  /** `expected` is the newest revision that this person has seen. */
  save: (id: string, expected: number, draft: Draft) => Promise<void>;
  /** Visitors get this revision, or none. `expected` is `decided` as this person has seen it. */
  publish: (id: string, expected: number, revision: number | null) => Promise<void>;
  /** What a visitor would get who asks this now. */
  ask: (trial: Trial) => Promise<TrialResult>;
}

export function createTextDesk(deps: TrialDeps, { person, need, act }: AtWork): TextDesk {
  const { texts } = deps.database;

  async function whole(id: string): Promise<WholeText> {
    return found(await texts.read(id, REVISIONS_SHOWN));
  }

  return {
    async list(site) {
      need('read');
      return texts.list(site);
    },
    async read(id) {
      need('read');
      return whole(id);
    },
    async create(text) {
      await texts.create(act('knowledge'), text);
      return whole(text.id);
    },
    async save(id, expected, draft) {
      await texts.save(act('knowledge'), { id, expected, draft });
    },
    async publish(id, expected, revision) {
      await texts.publish(act('knowledge'), { id, expected, revision });
    },
    async ask(trial) {
      need('knowledge');
      return tryQuestion(deps, person, trial);
    },
  };
}
