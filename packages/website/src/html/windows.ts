// Windows that lie over a page, such as one about cookies.
import {
  attribute,
  childrenOf,
  type Element,
  elementsIn,
  isHidden,
  namesOf,
  roleOf,
  wordsIn,
} from './elements.ts';

const ROLES = wordsIn('dialog alertdialog');
const NAMES = /(?:^|[-_])(?:dialog|drawer|modal|offcanvas|popup)(?:$|[-_])/iu;

/**
 * Who opens a window often says of all that stands beside it that nobody sees it, so that a screen reader stays in the
 * window. For us that is the page itself, so this takes it back.
 */
export function uncover(body: Element): void {
  const parts = childrenOf(body);
  if (parts.some((part) => holdsOpenWindow(part))) {
    for (const part of parts.filter((one) => !isWindow(one))) {
      part.attrs = part.attrs.filter(({ name }) => name !== 'aria-hidden');
    }
  }
}

function holdsOpenWindow(part: Element): boolean {
  const seen = isHidden(part) ? [] : [part, ...elementsIn(part, isHidden)];
  return seen.some((one) => isOpen(one) && !isHidden(one));
}

function isOpen(element: Element): boolean {
  return element.tagName === 'dialog'
    ? attribute(element, 'open') !== undefined
    : ROLES.has(roleOf(element));
}

/** Also one that is closed. */
function isWindow(element: Element): boolean {
  return ROLES.has(roleOf(element)) || namesOf(element).some((name) => NAMES.test(name));
}
