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
  const parts = elementsIn(body, (part) => isHidden(part) || isWindow(part));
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
  return lettersOf(parts.flatMap((part) => [part, ...elementsIn(part, isCode)]));
}

/** What stands directly in them. */
function lettersOf(elements: Element[]): number {
  let letters = 0;
  for (const element of elements.filter((one) => !isCode(one))) {
    for (const node of element.childNodes) {
      letters += isText(node) ? node.value.trim().length : 0;
    }
  }
  return letters;
}
