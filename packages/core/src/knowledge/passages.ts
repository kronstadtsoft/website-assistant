// What a search finds: neighbouring parts of a text, so many that together they say what they are about. A page with a
// hundred small things has a few passages and not a hundred. All models read a passage in the same form.
import { grouped } from '../shared/grouped.ts';
import { visible } from '../shared/plain-text.ts';
import { partsOf } from './parts.ts';
import type { PublishedText, TextName } from './text-store.ts';

/** Goes up when texts are cut or read in another way. The vectors of the old passages then count no more. */
export const CUT = 4;

/** In letters. Enough to say what it is about, and still about one thing. A long part is a passage by itself. */
const LONG = 1000;

export interface Passage {
  text: TextName;
  parts: ReadPart[];
}

interface CutPart {
  /** The title of the text and the headings above. Without them a price or a time says little. */
  path: string[];
  paragraphs: string[];
}

/** A part of a text, as it is read in its passage. */
export interface ReadPart extends CutPart {
  /** The headings that were not read just before. */
  above: string[];
}

export interface CutText {
  text: TextName;
  /** All of it, when visitors get it word for word. */
  exact: string | null;
  /** In the order of the text. */
  passages: Passage[];
}

export function cut({ body, isExact, ...text }: PublishedText): CutText {
  const title = visible(text.title);
  const parts = partsOf(body).map(({ headings, paragraphs }) => ({
    path: [title, ...headings].filter((words) => words !== ''),
    paragraphs,
  }));
  const passages = grouped(parts, (part, before) => linesOf(readAfter(before, part)).length, LONG);
  return {
    text,
    exact: isExact ? visible(body).trim() : null,
    passages: passages.map((some) => ({
      text,
      parts: some.map((part, index) => readAfter(some[index - 1], part)),
    })),
  };
}

export function asRead({ parts }: Passage): string {
  return parts.map((part) => linesOf(part)).join('\n');
}

function linesOf({ above, paragraphs }: ReadPart): string {
  return [...above, ...paragraphs].join('\n');
}

function readAfter(before: CutPart | undefined, { path, paragraphs }: CutPart): ReadPart {
  return { path, above: headingsAfter(before?.path ?? [], path), paragraphs };
}

/** Those of `path` that must be read after what stands under `before`, with their levels. */
export function headingsAfter(before: string[], path: string[]): string[] {
  const other = path.findIndex((words, level) => words !== before[level]);
  // Back under a higher heading, that one is read again. Otherwise this would seem to stand under the last one.
  const same = path.length < before.length ? path.length - 1 : path.length;
  const from = other === -1 ? same : other;
  return path.slice(from).map((words, index) => `${'#'.repeat(from + index + 1)} ${words}`);
}
