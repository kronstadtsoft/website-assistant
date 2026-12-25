// Small questions about a page as the parser gives it.
import type { DefaultTreeAdapterTypes } from 'parse5';

type Node = DefaultTreeAdapterTypes.ChildNode;
type Parent = DefaultTreeAdapterTypes.ParentNode;
export type Element = DefaultTreeAdapterTypes.Element;

/** Nobody means more. Deeper parts are not read, so that a page cannot use up the memory. */
export const MOST_DEPTH = 200;

export function isElement(node: Node): node is Element {
  return 'tagName' in node;
}

export function isText(node: Node): node is DefaultTreeAdapterTypes.TextNode {
  return node.nodeName === '#text';
}

export function attribute({ attrs }: Element, name: string): string | undefined {
  return attrs.find((attr) => attr.name === name)?.value;
}

/** Where it leads, as it is written. */
export function hrefOf(element: Element): string {
  return attribute(element, 'href')?.trim() ?? '';
}

/** What stands in an attribute that is a list. */
export function listIn(element: Element, name: string): string[] {
  return attribute(element, name)?.split(/\s+/u) ?? [];
}

/** The same without capital letters, where they mean nothing. */
export function smallListIn(element: Element, name: string): Set<string> {
  return new Set(listIn(element, name).map((one) => one.toLowerCase()));
}

export function roleOf(element: Element): string {
  return attribute(element, 'role')?.toLowerCase() ?? '';
}

/** Its identifier and its classes. */
export function namesOf(element: Element): string[] {
  return [attribute(element, 'id') ?? '', ...listIn(element, 'class')];
}

/** What is in it, at any depth, in the order of the page. But not what is in those that are closed. */
export function elementsIn(
  parent: Parent,
  isClosed: (element: Element) => boolean = () => false,
): Element[] {
  const found: Element[] = [];
  const waiting = childrenOf(parent).toReversed();
  for (let element = waiting.pop(); element; element = waiting.pop()) {
    found.push(element);
    for (const child of isClosed(element) ? [] : childrenOf(element).toReversed()) {
      waiting.push(child);
    }
  }
  return found;
}

export function childrenOf(parent: Parent): Element[] {
  return parent.childNodes.filter((node) => isElement(node));
}

/** The element, and those that it lies in, from the inside. */
export function aroundOf(element: Element): Element[] {
  const around: Element[] = [];
  for (let place: Parent | null = element; place && 'tagName' in place; place = place.parentNode) {
    around.push(place);
  }
  return around;
}

export function isInMenu(element: Element): boolean {
  return aroundOf(element).some((one) => isNavigation(one));
}

export function isNavigation(element: Element): boolean {
  return element.tagName === 'nav' || roleOf(element) === 'navigation';
}

/** What no browser shows, whatever the page says. */
const CODE = new Set(['head', 'script', 'style', 'noscript', 'template', 'datalist']);
const NOT_THERE = /(?:^|;)\s*display\s*:\s*none\b/iu;
const NOT_SEEN = /(?:^|;)\s*visibility\s*:\s*hidden\b/iu;

export function isCode({ tagName }: Element): boolean {
  return CODE.has(tagName);
}

/** Whether the page itself says that nobody sees it. Its style sheets are not read. */
export function isHidden(element: Element): boolean {
  return (
    isAbsent(element) ||
    attribute(element, 'aria-hidden') === 'true' ||
    NOT_SEEN.test(attribute(element, 'style') ?? '')
  );
}

/** Whether it does not even take a place, so that what is around it moves together. */
export function isAbsent(element: Element): boolean {
  return (
    isCode(element) ||
    attribute(element, 'hidden') !== undefined ||
    NOT_THERE.test(attribute(element, 'style') ?? '')
  );
}

/** The words of a list that is written with spaces. */
export function wordsIn(list: string): Set<string> {
  return new Set(list.split(' '));
}

export function inOneLine(text: string): string {
  return text.replaceAll(/\s+/gu, ' ').trim();
}
