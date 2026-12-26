// Windows that lie over a page, such as one about cookies.
import {
  attribute,
  childrenOf,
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
/** These belong to a page as a whole. The contacts are often in them. */
const WITH_THE_PAGE = wordsIn('header main footer');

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
  let page: Element | null = null;
  for (const part of others.filter((one) => isHidden(one) && !isAbsent(one))) {
    const letters = lettersOf([part, ...elementsIn(part, isCode)]);
    if (letters > most) {
      most = letters;
      page = part;
    }
  }
  if (page?.parentNode && 'tagName' in page.parentNode) {
    const around = childrenOf(page.parentNode).filter(({ tagName }) => WITH_THE_PAGE.has(tagName));
    for (const part of [page, ...around]) {
      part.attrs = part.attrs.filter(({ name }) => name !== 'aria-hidden');
    }
  }
}

function isOpen(window: Element): boolean {
  const isClosed = window.tagName === 'dialog' && attribute(window, 'open') === undefined;
  return !isClosed && !isHidden(window);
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
