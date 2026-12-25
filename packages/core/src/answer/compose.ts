// How an answer is made, from the published texts to the text that the visitor sees. It stores nothing and knows no platform.
import type { DecisionRecord, ModelCost } from '../chat/turn.ts';
import { destinationOf, hostOf } from '../contacts/links.ts';
import type { Found } from '../knowledge/search.ts';
import type { TextName } from '../knowledge/text-store.ts';
import type { AnswerStep, Outcome, Reason, SentenceCheck } from '../shared/values.ts';
import { safeWords } from '../trace/failure.ts';
import type { Describe, Tracer } from '../trace/tracer.ts';
import { byModel, type Reply } from './model.ts';
import { isTooLong, type Models, ROUNDS, type WriteRequest, type Written } from './model-tasks.ts';
import { PROMPT } from './prompts.ts';
import type { Reading } from './reading.ts';
import { joined, type Sentence, sentencesOf } from './sentences.ts';
import type { Trust } from './trust.ts';

/** How many of the nearest texts a decision record names. */
const NEAREST = 5;

export interface Composed {
  outcome: Outcome;
  text: string | null;
  /** The texts that the shown answer comes from, as the visitor sees them. */
  used: TextName[];
  /** Those, and the ones that confirm its contacts. When one of them is gone, the answer is not true any more. */
  behind: TextName[];
  record: Omit<DecisionRecord, 'trace' | 'ms'>;
}

const NOTHING = { text: null, used: [], behind: [] };

/** An answer that no model was asked for. */
export function withoutModel(found: Found, reason: 'no texts' | 'no model' | 'budget'): Composed {
  return {
    ...NOTHING,
    outcome: 'fallback',
    record: recordOf(found, reason, { sentences: [], costs: [] }),
  };
}

export async function compose(found: Found, using: ComposeWith): Promise<Composed> {
  return new Composition(found, using).run();
}

/** What an answer is made with. */
interface ComposeWith {
  /** The question, and what was found for it, as the model reads it. */
  asked: WriteRequest & { reading: Reading };
  trust: Trust;
  models: Models;
  tracer: Tracer;
}

/** How an answer ended. */
interface End {
  outcome: Outcome;
  reason: Reason;
}

/** What a check says about a sentence. */
interface Finding {
  check: SentenceCheck;
  /** Empty when there is none. */
  problem: string;
}
type Judged = Sentence & Finding;
const GOOD = new Set<SentenceCheck>(['passed', 'exact']);
const EXACT: Finding = { check: 'exact', problem: '' };
const NOT_CHECKED: Finding = { check: 'not checked', problem: '' };

const NOT_SUPPORTED: End = { outcome: 'fallback', reason: 'not supported' };
const TOO_LONG: End = { outcome: 'fallback', reason: 'too long' };

/** One answer in the making. It counts what every call costs and ends with a record of all decisions. */
class Composition {
  readonly #found: Found;
  readonly #using: ComposeWith;
  readonly #costs: ModelCost[] = [];
  /** As they were written last, with what the checks say about them. */
  #sentences: Judged[] = [];

  constructor(found: Found, using: ComposeWith) {
    this.#found = found;
    this.#using = using;
  }

  async run(): Promise<Composed> {
    let end: End | null = null;
    for (let round = 1; round <= ROUNDS && end === null; round += 1) {
      end = await this.#round();
    }
    const { outcome, reason } = end ?? NOT_SUPPORTED;
    return {
      ...(reason === 'shown' ? this.#shown() : NOTHING),
      outcome,
      record: recordOf(this.#found, reason, { sentences: this.#sentences, costs: this.#costs }),
    };
  }

  /** Writes the answer and checks it. Null when it did not pass. The next round then knows why. */
  async #round(): Promise<End | null> {
    const { asked, models } = this.#using;
    const written = await this.#call('write', async () => models.write(asked, this.#sentences));
    if (!written.ok) {
      return endOfFailure(written);
    }
    const sentences = sentencesOf(written.value.sentences, asked.reading);
    return this.#endWithoutAnswer(written.value.kind, sentences) ?? this.#check(sentences);
  }

  /** What is known without a model comes first, so that nobody pays for the check of an answer that cannot be shown. */
  async #check(sentences: Sentence[]): Promise<End | null> {
    const { asked, models, trust } = this.#using;
    const named = sentences.flatMap(({ from }) => from);
    const evidence = isTooLong(sentences) ? null : asked.reading.around(named);
    if (evidence === null) {
      this.#note(sentences, []);
      return TOO_LONG;
    }
    const known = knownOf(sentences, trust);
    // Also when the check then fails, staff see what was written.
    this.#note(sentences, known);
    if (known.some((finding) => finding !== null)) {
      return null;
    }
    const checked = await this.#call('check', async () =>
      models.check(asked, { evidence, sentences }),
    );
    if (!checked.ok) {
      return endOfFailure(checked);
    }
    this.#note(
      sentences,
      checked.value.problems.map((problem) => judged(problem)),
    );
    if (this.#sentences.some(({ check }) => !GOOD.has(check))) {
      return null;
    }
    return checked.value.isAnswer
      ? { outcome: 'answered', reason: 'shown' }
      : { outcome: 'fallback', reason: 'not in the texts' };
  }

  /** What was found about each sentence. A text of the team stays exact, whatever that is. */
  #note(sentences: Sentence[], findings: (Finding | null)[]): void {
    this.#sentences = sentences.map((one, at) => ({
      ...one,
      ...(one.isExact ? EXACT : (findings[at] ?? NOT_CHECKED)),
    }));
  }

  /** Null when there is an answer to check. */
  #endWithoutAnswer(kind: Written['kind'], sentences: Sentence[]): End | null {
    if (kind === 'small_talk' || kind === 'off_topic') {
      this.#sentences = [];
      return kind === 'small_talk'
        ? { outcome: 'small_talk', reason: 'small talk' }
        : { outcome: 'off_topic', reason: 'off topic' };
    }
    if (kind === 'unknown' || sentences.length === 0) {
      // After a first answer that did not pass, that one says more about why there is none.
      return this.#sentences.length > 0
        ? NOT_SUPPORTED
        : { outcome: 'fallback', reason: 'not in the texts' };
    }
    return null;
  }

  #shown(): Pick<Composed, 'text' | 'used' | 'behind'> {
    const { trust } = this.#using;
    const text = joined(this.#sentences);
    const own = textsOf(this.#sentences);
    const used = own.map((one) => safeSourceOf(one, trust));
    const seen = [text, ...used.flatMap(({ title, url }) => [title, url ?? ''])].join('\n');
    return { text, used, behind: [...new Set([...own, ...trust.behind(seen)])] };
  }

  async #call<T>(name: AnswerStep, ask: () => Promise<Reply<T>>): Promise<Reply<T>> {
    const reply = await this.#using.tracer.step(name, ask, describeReply);
    this.#costs.push(reply);
    return reply;
  }
}

/** The visitor sees the sources too, and somebody else can have written the title and the address of a page. */
function safeSourceOf(source: TextName, { strangerIn }: Trust): TextName {
  const { title, url } = source;
  if (url === null) {
    return source;
  }
  const isSafe = strangerIn(url) === null;
  const place = isSafe ? url : hostOf(destinationOf(url));
  return { ...source, title: strangerIn(title) === null ? title : place, url: isSafe ? url : null };
}

/** What is known about each sentence without a model. */
function knownOf(sentences: Sentence[], { strangerIn }: Trust): (Finding | null)[] {
  const strangers = sentences.map(({ text, isExact }) => (isExact ? null : strangerIn(text)));
  // A number can also begin in one sentence and end in the next one.
  const isSplit = strangers.every((stranger) => stranger === null);
  const inAll = isSplit ? strangerIn(joined(sentences)) : null;
  return sentences.map(({ from, isExact }, at): Finding | null => {
    const stranger = strangers[at] ?? inAll;
    if (isExact) {
      return null;
    }
    if (from.length === 0) {
      return { check: 'no source', problem: 'It names no paragraph.' };
    }
    return stranger === null ? null : { check: 'not confirmed', problem: notConfirmed(stranger) };
  });
}

function notConfirmed(stranger: string): string {
  return `The team has not confirmed ${stranger}. Use the one in a section by "team". Without one, what was asked is "unknown".`;
}

function judged(problem: string): Finding {
  return { check: problem === '' ? 'passed' : 'not supported', problem };
}

function textsOf(sentences: Sentence[]): TextName[] {
  const sources = sentences.flatMap(({ from }) => from.map(({ source }) => source));
  return [...new Set(sources.flatMap(({ name }) => name ?? []))];
}

function recordOf(
  { texts, nearest }: Found,
  reason: Reason,
  { sentences, costs }: { sentences: Judged[]; costs: ModelCost[] },
): Composed['record'] {
  const named = [...new Set(sentences.flatMap(({ from }) => from))];
  // All the texts would repeat the same long list in every answer.
  const sources = [...new Set([...textsOf(sentences), ...nearest.slice(0, NEAREST)])];
  return {
    prompt: PROMPT,
    reason,
    sources: sources.map(({ kind, textId, revision, title }) => ({
      kind,
      textId,
      revision,
      title,
    })),
    texts: texts.length,
    paragraphs: named.map(({ source, path, words }) => ({
      textId: source.name?.textId ?? null,
      about: path.join(' > '),
      words,
    })),
    sentences: sentences.map(({ text, from, check, problem }) => ({
      text,
      from: from.map((paragraph) => named.indexOf(paragraph)),
      check,
      problem,
    })),
    costs: byModel(costs),
  };
}

function endOfFailure({ kind }: { kind: 'budget' | 'call' | 'reply' }): End {
  switch (kind) {
    case 'budget': {
      return { outcome: 'fallback', reason: 'budget' };
    }
    case 'call': {
      return { outcome: 'failed', reason: 'error' };
    }
    // The same question would only get such a reply again, and it was paid for.
    case 'reply': {
      return { outcome: 'fallback', reason: 'error' };
    }
  }
}

function describeReply(reply: Reply<unknown>): ReturnType<Describe<Reply<unknown>>> {
  const { fresh, cacheRead, cacheWrite, out } = reply.usage;
  const failure = reply.ok ? {} : { reason: safeWords(`${reply.kind}: ${reply.reason}`) };
  return {
    ok: reply.ok,
    model: reply.model,
    calls: reply.calls,
    prompt: PROMPT,
    nanoUsd: reply.nanoUsd,
    tokensIn: fresh + cacheRead + cacheWrite,
    tokensCached: cacheRead,
    tokensOut: out,
    ...failure,
  };
}
