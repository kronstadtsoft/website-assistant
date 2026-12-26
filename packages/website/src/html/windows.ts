// Windows that lie over a page, such as one about cookies.
import {
  attribute,
  type Element,
  elementsIn,
  isAbsent,
  isCode,
  isHidden,
  isText,
  roleOf,
  wordsIn,
} from './elements.ts';

const ROLES = wordsIn('dialog alertdialog');
/** What pages are made of. A closed menu or cart is most often something else. */
const OF_A_PAGE = wordsIn('address article footer h1 h2 h3 header main p section table');
const LEADS_ELSEWHERE = wordsIn('a button');
/** In letters. */
const LONGEST_ENTRY = 30;

export function isWindow(element: Element): boolean {
  return (
    element.tagName === 'dialog' ||
    ROLES.has(roleOf(element)) ||
    attribute(element, 'aria-modal') === 'true'
  );
}

/**
 * Who opens a window often says of all beside it that nobody sees it, so that a screen reader stays in the window. For us
 * that is the page itself, so this takes it back. Menus and carts that are closed say the same, but only the page has
 * more text than all that is left without it.
 */
export function uncover(body: Element): void {
  const parts = elementsIn(body, (part) => isHidden(part) || isWindow(part) || isNoText(part));
  if (!parts.some((part) => isWindow(part) && isOpen(part))) {
    return;
  }
  const others = parts.filter((part) => !isWindow(part));
  let most = lettersOf([body, ...others.filter((part) => !isHidden(part))]);
  let page: Element[] = [];
  for (const beside of besideEachOther(
    others.filter((part) => isHidden(part) && !isAbsent(part)),
  )) {
    const letters = lettersIn(beside);
    if (letters > most) {
      most = letters;
      page = beside;
    }
  }
  for (const part of page) {
    part.attrs = part.attrs.filter(({ name }) => name !== 'aria-hidden');
  }
}

/** For each place with hidden parts, those that can be the page: the longest, and what pages are made of. */
function besideEachOther(hidden: Element[]): Element[][] {
  const places = Map.groupBy(hidden, ({ parentNode }) => parentNode);
  return Array.from(places.values(), (parts) => {
    const longest = Math.max(...parts.map((part) => lettersIn([part])));
    return parts.filter((part) => OF_A_PAGE.has(part.tagName) || lettersIn([part]) === longest);
  });
}

function isOpen(window: Element): boolean {
  const isClosed = window.tagName === 'dialog' && attribute(window, 'open') === undefined;
  return !isClosed && !isHidden(window);
}

function lettersIn(parts: Element[]): number {
  return lettersOf(parts.flatMap((part) => [part, ...elementsIn(part, isNoText)]));
}

function lettersOf(elements: Element[]): number {
  return ownTextOf(elements.filter((element) => !isNoText(element))).length;
}

/** The entry of a menu is none: a closed menu often has more letters than a short page. A product with its price is. */
function isNoText(element: Element): boolean {
  if (!LEADS_ELSEWHERE.has(element.tagName)) {
    return isCode(element);
  }
  const name = ownTextOf([element, ...elementsIn(element, isCode)]);
  return name.length <= LONGEST_ENTRY && !/\d/u.test(name);
}

/** What stands directly in them. */
function ownTextOf(elements: Element[]): string {
  const nodes = elements.flatMap((element) => element.childNodes);
  return nodes.map((node) => (isText(node) ? node.value.trim() : '')).join('');
}
