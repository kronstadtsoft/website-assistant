import type { PublishedText, RevisionRef } from './text-store.ts';
import type { Vector } from './vectors.ts';

/** What was learned about one revision: the vectors of its passages, in their order. */
export interface Learned extends RevisionRef {
  vectors: Vector[];
}

interface Moment {
  model: string;
  now: number;
}

/** `model` also says how the texts were cut. What another one has learned is of no use. */
export interface VectorStore {
  ofSite: (site: string, model: string) => Promise<Learned[]>;
  /**
   * The sites with texts that visitors get and that nobody has learned yet. Only those whose texts have more letters
   * than this together, because the others are read whole.
   */
  sitesToLearn: (moment: Moment & { letters: number }) => Promise<string[]>;
  /** The texts of a site that visitors get and that nobody has learned yet. */
  missing: (site: string, moment: Moment) => Promise<PublishedText[]>;
  /** In place of what was learned about these texts before. Leaves out what is not public any more. */
  save: (model: string, learned: Learned[], now: number) => Promise<void>;
  /** Forgets the revisions that visitors do not get any more. Returns how many. */
  forget: (now: number) => Promise<number>;
}
