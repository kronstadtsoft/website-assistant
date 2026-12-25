// Puts the blocks of a page together, so that every paragraph can be understood without the ones around it.
import { sumOf } from './part.ts';
import type { Block } from './to-text.ts';

/** In letters. A longer list goes on in a new paragraph. */
const MOST = 800;
/** A line this short says little without the next one, such as a name and its price. */
const SHORT = 80;
const ENDS = /[.!?…]["”»)]?$/u;

export function bodyOf(blocks: Block[]): string {
  const paragraphs: Block[][] = [];
  for (const block of blocks) {
    const last = paragraphs.at(-1);
    if (last && belongs(last, block)) {
      last.push(block);
    } else {
      paragraphs.push([block]);
    }
  }
  return paragraphs
    .map((paragraph) => paragraph.map((block) => asLine(block)).join('\n'))
    .join('\n\n');
}

/** Whether it goes on in the same paragraph. */
function belongs(paragraph: Block[], block: Block): boolean {
  const length = sumOf([...paragraph, block], ({ text }) => text.length);
  const last = paragraph.at(-1);
  return last !== undefined && length <= MOST && goesOn(last, block);
}

function goesOn(last: Block, { kind }: Block): boolean {
  if (last.kind === 'heading' || kind === 'heading') {
    return false;
  }
  const isUnfinished = last.kind === 'text' && last.text.length < SHORT && !ENDS.test(last.text);
  return isUnfinished || kind === 'item' || (kind === 'picture' && last.kind === 'picture');
}

function asLine({ kind, level, text }: Block): string {
  switch (kind) {
    case 'heading': {
      return `${'#'.repeat(level)} ${text}`;
    }
    case 'item': {
      return `- ${text}`;
    }
    case 'text':
    case 'picture': {
      return text;
    }
  }
}
