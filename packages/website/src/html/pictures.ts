// What the pictures of a page say, and when that is worth a line.
import { attribute, type Element, inOneLine, roleOf, wordsIn } from './elements.ts';
import type { Block } from './to-text.ts';

const DECORATION = wordsIn('presentation none');
/** Programs write the name of the file there when nobody describes the picture. */
const FILE =
  /^\S+\.\w{3,4}$|^(?:img|dsc|image|photo|screenshot|untitled)?[\s\d_-]*$|^[^\s_]*_[^\s\d]*\d\S*$/iu;

/** What a picture shows, in the words of the page. */
export function wordsOfPicture(element: Element): string {
  const words = inOneLine(attribute(element, 'alt') ?? '');
  return DECORATION.has(roleOf(element)) || FILE.test(words) ? '' : words;
}

export function isOfPictures(blocks: Block[]): boolean {
  return blocks.every(({ kind }) => kind === 'picture');
}

/** Leaves out pictures that only say again what stands right beside them, such as the name of a product. */
export function withoutNames(blocks: Block[]): Block[] {
  const following = wordsBelow(blocks);
  let beside = new Set<string>();
  return blocks.filter(({ kind, text }, index) => {
    if (kind !== 'picture') {
      beside = new Set([text]);
      return true;
    }
    const isNews = !beside.has(text) && following[index] !== text;
    beside.add(text);
    return isNews;
  });
}

/** For each block the next text that is no picture. */
function wordsBelow(blocks: Block[]): string[] {
  let words = '';
  return blocks
    .toReversed()
    .map(({ kind, text }) => {
      const below = words;
      words = kind === 'picture' ? words : text;
      return below;
    })
    .toReversed();
}
