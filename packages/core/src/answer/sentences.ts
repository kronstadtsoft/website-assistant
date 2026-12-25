// From what the model wrote to the sentences that a visitor may get. Some texts are shown word for word, such as what a
// doctor or a lawyer has approved. The model still decides when one of them answers the question. What it writes from
// such a text gives way to the text itself.
import { visible } from '../shared/plain-text.ts';
import type { Paragraph, Reading, ReadText } from './reading.ts';

/** As the model writes it. */
export interface WrittenSentence {
  text: string;
  /** The numbers of the paragraphs that it comes from. */
  from: number[];
}

export interface Sentence {
  text: string;
  /** Only paragraphs that exist, each once. */
  from: Paragraph[];
  /** Whether it is a whole text of the team, and not a sentence of the model. */
  isExact: boolean;
}

/** Whoever names more has not said where the sentence comes from. */
export const MOST_NAMED = 20;

export function sentencesOf(
  written: WrittenSentence[],
  { named }: Pick<Reading, 'named'>,
): Sentence[] {
  // A text that several sentences come from is shown once.
  const given = new Set<ReadText>();
  return written.flatMap((sentence): Sentence[] => {
    const numbers = new Set(sentence.from);
    const from = numbers.size > MOST_NAMED ? [] : named([...numbers]);
    const exact = new Set(
      from.map(({ source }) => source).filter((source) => source.exact !== null),
    );
    const fresh = [...exact].filter((source) => !given.has(source));
    for (const source of fresh) {
      given.add(source);
    }
    const text = visible(sentence.text).trim();
    if (exact.size === 0) {
      return text === '' ? [] : [{ text, from, isExact: false }];
    }
    return fresh.map((source) => ({
      text: source.exact ?? '',
      from: source.paragraphs,
      isExact: true,
    }));
  });
}

/** Sentences follow each other on a line. A text has lines of its own, so a blank line says where it begins and ends. */
export function joined(sentences: Pick<Sentence, 'text' | 'isExact'>[]): string {
  const [first, ...others] = sentences;
  let all = first?.text ?? '';
  let isAlone = first?.isExact === true;
  for (const { text, isExact } of others) {
    all += (isAlone || isExact ? '\n\n' : ' ') + text;
    isAlone = isExact;
  }
  return all;
}
