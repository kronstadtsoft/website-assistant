// What somebody needs who measures the assistant, beside the assistant itself.
import type { Means } from './answer/ask-within.ts';
import type { ChatModel, Reply } from './answer/model.ts';
import { createModels } from './answer/model-tasks.ts';
import { createReading } from './answer/reading.ts';
import { partsOf } from './knowledge/parts.ts';
import { cut } from './knowledge/passages.ts';
import type { PublishedText } from './knowledge/text-store.ts';
import { must } from './shared/must.ts';

export { PROMPT } from './answer/prompts.ts';
export { mask } from './chat/mask.ts';

/** A sentence that an answer could have. */
interface Claim {
  /** The name of the site. */
  site: string;
  text: PublishedText;
  /** What stands in the text above the paragraph that it comes from. */
  above: string;
  paragraph: string;
  sentence: string;
}

/** What this model finds wrong with a sentence, or an empty text. */
export async function problemWith(
  { site, text, above, paragraph, sentence }: Claim,
  judge: ChatModel,
  means: Means,
): Promise<Reply<string>> {
  const whole = cut(text);
  const reading = createReading(
    { name: site, contacts: [] },
    { by: 'all', texts: [whole], passages: whole.passages, byTeam: [] },
    // Nobody shows it, so the contacts in it can stay.
    { hidden: (words) => words },
  );
  // A long paragraph can be cut into several.
  const end = paragraphsIn(`${above}\n\n${paragraph}`);
  const from = reading.all.slice(end - paragraphsIn(paragraph), end);
  if (from.length === 0) {
    throw new Error('this paragraph is not in the text');
  }
  const reply = await createModels({ writer: judge, judge }, means).check(
    // Nobody asked for it.
    { site, question: '', earlier: [], reading, isAll: true },
    { evidence: must(reading.around(from)), sentences: [{ text: sentence, from, isExact: false }] },
  );
  return reply.ok ? { ...reply, value: must(reply.value.problems[0]) } : reply;
}

function paragraphsIn(body: string): number {
  return partsOf(body).flatMap(({ paragraphs }) => paragraphs).length;
}
