// What visitors can read of a page, as a tree. Everything after this works only with what is in it.
import { isContactLink } from './contact-link.ts';
import {
  attribute,
  type Element,
  hrefOf,
  inOneLine,
  isAbsent,
  isElement,
  isText,
  MOST_DEPTH,
  roleOf,
  wordsIn,
} from './elements.ts';
import { isTab, type Openers, openersIn } from './openers.ts';
import { isSkipped } from './skipped.ts';

export interface Part {
  /** Of a gap it is empty. */
  tag: string;
  element: Element;
  children: (Part | string)[];
  /** What people see when they press it. */
  opens: Element[];
  /** How many letters are in it. */
  letters: number;
  /** How many links to other pages are in it, and how many letters are in those. */
  links: number;
  linked: number;
  /** How many of these links say a number, such as a price. */
  numbered: number;
  /** It lies in an article, a section or the main part, so that a header or a footer belongs to that. */
  isInside: boolean;
}

/** From the highest to the lowest. */
export const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const SECTIONS = wordsIn('article section main');

export function partOf(page: Element): Part {
  return read(page, openersIn(page, isSkipped), { depth: 1, isInside: false, isInLines: false });
}

export function isPart(child: Part | string): child is Part {
  return typeof child !== 'string';
}

/** All that is directly in it, without the text between. */
export function partsOf({ children }: Part): Part[] {
  return children.filter((child) => isPart(child));
}

/** The first one in the order of the page. */
export function firstIn(part: Part, isWanted: (part: Part) => boolean): Part | undefined {
  for (const child of partsOf(part)) {
    const found = isWanted(child) ? child : firstIn(child, isWanted);
    if (found) {
      return found;
    }
  }
  return undefined;
}

/** It and all that is in it, in the order of the page. */
export function allIn(part: Part): Part[] {
  return [part, ...partsOf(part).flatMap((child) => allIn(child))];
}

/** The same part with a gap for each unwanted one in it. */
export function without(part: Part, isUnwanted: (part: Part) => boolean): Part {
  const children = part.children.map((child) => {
    if (!isPart(child)) {
      return child;
    }
    return isUnwanted(child) ? gapOf(child.element) : without(child, isUnwanted);
  });
  return children.every((child, index) => child === part.children[index])
    ? part
    : partWith(part, children);
}

/** Stands for what is left out, so that the words on both sides do not meet, and a cell keeps its place in a table. */
export function gapOf(element: Element): Part {
  const sign = signOf(element);
  return {
    tag: '',
    element,
    children: sign === '' ? [] : [sign],
    opens: [],
    letters: 0,
    links: 0,
    linked: 0,
    numbered: 0,
    isInside: false,
  };
}

/** A dash or a comma that only screen readers do not say. Visitors see it, and without it a number would be another one. */
function signOf(element: Element): string {
  const [node, ...others] = element.childNodes;
  const words = node && isText(node) && others.length === 0 ? node.value : '';
  const isShown = attribute(element, 'aria-hidden') === 'true' && !isAbsent(element);
  return isShown && /^\s*[\p{P}\p{S}]{1,3}\s*$/u.test(words) ? words : '';
}

interface Place {
  depth: number;
  isInside: boolean;
  /** Where the lines of the text are the lines that visitors see. */
  isInLines: boolean;
}

function read(element: Element, openers: Openers, { depth, isInside, isInLines }: Place): Part {
  const { tagName } = element;
  const place = {
    depth: depth + 1,
    isInside: isInside || SECTIONS.has(tagName) || roleOf(element) === 'main',
    isInLines: isInLines || tagName === 'pre',
  };
  const spaces = place.isInLines ? /[^\S\n]+/gu : /\s+/gu;
  const children = element.childNodes.flatMap((node): (Part | string)[] => {
    if (isText(node)) {
      return [node.value.replaceAll(spaces, ' ')];
    }
    if (!isElement(node) || depth >= MOST_DEPTH) {
      return [];
    }
    return [isSkipped(node, openers.opened) ? gapOf(node) : read(node, openers, place)];
  });
  return partWith({ element, isInside, opens: openers.opens.get(element) ?? [] }, children);
}

function partWith(
  { element, isInside, opens }: Pick<Part, 'element' | 'isInside' | 'opens'>,
  children: Part['children'],
): Part {
  const parts = children.filter((child) => isPart(child));
  const letters = sumOf(children, (child) =>
    isPart(child) ? child.letters : inOneLine(child).length,
  );
  const isLink = isLinkToPage(element);
  return {
    tag: element.tagName,
    element,
    children,
    opens,
    letters,
    links: isLink ? 1 : sumOf(parts, ({ links }) => links),
    linked: isLink ? letters : sumOf(parts, ({ linked }) => linked),
    numbered: isLink ? Number(hasNumber(children)) : sumOf(parts, ({ numbered }) => numbered),
    isInside,
  };
}

function hasNumber(children: Part['children']): boolean {
  return children.some((child) => (isPart(child) ? hasNumber(child.children) : /\d/u.test(child)));
}

export function sumOf<T>(all: T[], valueOf: (one: T) => number): number {
  let sum = 0;
  for (const one of all) {
    sum += valueOf(one);
  }
  return sum;
}

function isLinkToPage(element: Element): boolean {
  return (
    element.tagName === 'a' &&
    !/^(?:javascript:|#|$)/iu.test(hrefOf(element)) &&
    !isContactLink(element) &&
    !isTab(element)
  );
}
